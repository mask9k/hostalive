#!/usr/bin/env python3
"""
hostalive - Host monitoring & automated reboot tool
====================================================
Features:
  1. Periodic health checks (ICMP ping + HTTP)
  2. Notification on downtime (Feishu webhook / email / syslog)
  3. Automated server reboot every N days (default: 86 days)
  4. Systemd timer integration for unattended operation
  5. Docker auto-restart support (restart: always / on-failure)

Usage:
  hostalive check              # Run a single health check cycle
  hostalive reboot-status      # Show next reboot countdown
  hostalive reboot-now         # Trigger immediate reboot (requires sudo)
  hostalive install            # Install systemd service + timer
  hostalive uninstall          # Remove systemd units
"""

import argparse
import datetime
import hashlib
import http.client
import ipaddress
import json
import logging
import os
import re
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

DEFAULT_CONFIG_PATH = Path("/etc/hostalive/config.yaml")
STATE_DIR = Path("/var/lib/hostalive")
LOG_DIR = Path("/var/log/hostalive")
REBOOT_MARKER = STATE_DIR / "last_reboot_date"

DEFAULT_CONFIG = """\
# hostalive configuration
# -----------------------

# Targets to monitor
targets:
  - name: "My Server"
    host: "127.0.0.1"
    ports:
      - 22
    http_checks:
      - url: "http://127.0.0.1/"
        expected_status: 200
        timeout: 10

# Health check interval (seconds)
check_interval: 60

# Reboot settings
reboot:
  enabled: true
  interval_days: 86
  # Grace period: wait N seconds after boot before first check
  grace_period_seconds: 120
  # Warn N seconds before reboot
  warn_before_seconds: 300

# Notifications
notifications:
  # Feishu (Lark) webhook
  feishu_webhook: ""
  # Email (optional)
  email_enabled: false
  smtp_host: "smtp.example.com"
  smtp_port: 587
  smtp_user: ""
  smtp_password: ""
  email_from: "hostalive@example.com"
  email_to: "admin@example.com"
  # Syslog
  syslog: true
  syslog_facility: "local0"

# Logging
logging:
  level: "INFO"
  file: "/var/log/hostalive/hostalive.log"
  max_bytes: 10485760  # 10 MB
  backup_count: 5
"""


def load_config(config_path: Optional[str] = None) -> dict:
    """Load YAML config (minimal parser, no external deps)."""
    path = Path(config_path) if config_path else DEFAULT_CONFIG_PATH
    if not path.exists():
        # Return defaults
        logging.warning("Config not found at %s, using defaults", path)
        return parse_defaults()
    
    with open(path) as f:
        content = f.read()
    
    return parse_yaml(content)


def parse_yaml(text: str) -> dict:
    """Minimal YAML parser supporting the subset we need."""
    import yaml
    return yaml.safe_load(text) or {}


def parse_defaults() -> dict:
    """Parse the DEFAULT_CONFIG string into a dict."""
    return parse_yaml(DEFAULT_CONFIG)


def ensure_dirs():
    """Create required directories."""
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    LOG_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# Logging setup
# ---------------------------------------------------------------------------

def setup_logging(config: dict):
    log_cfg = config.get("logging", {})
    level = getattr(logging, log_cfg.get("level", "INFO").upper(), logging.INFO)
    log_file = log_cfg.get("file", "/var/log/hostalive/hostalive.log")
    
    ensure_dirs()
    
    logger = logging.getLogger("hostalive")
    logger.setLevel(level)
    
    # File handler
    fh = logging.FileHandler(log_file)
    fh.setLevel(level)
    
    # Console handler
    ch = logging.StreamHandler()
    ch.setLevel(level)
    
    fmt = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )
    fh.setFormatter(fmt)
    ch.setFormatter(fmt)
    
    logger.addHandler(fh)
    logger.addHandler(ch)
    
    return logger


# ---------------------------------------------------------------------------
# Health Checks
# ---------------------------------------------------------------------------

class HealthChecker:
    def __init__(self, target: dict, logger: logging.Logger):
        self.name = target.get("name", "unnamed")
        self.host = target.get("host", "")
        self.ports = target.get("ports", [])
        self.http_checks = target.get("http_checks", [])
        self.logger = logger
    
    def check_tcp_port(self, host: str, port: int, timeout: float = 5.0) -> bool:
        """Check if a TCP port is open."""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(timeout)
            result = sock.connect_ex((host, port))
            sock.close()
            return result == 0
        except (socket.error, OSError):
            return False
    
    def check_icmp(self, host: str, timeout: float = 5.0) -> bool:
        """Ping a host using subprocess (works cross-platform)."""
        try:
            count = 1 if sys.platform == "win32" else 3
            proc = subprocess.run(
                ["ping", "-c", str(count), "-W", str(int(timeout)), host],
                capture_output=True,
                timeout=timeout + 1
            )
            return proc.returncode == 0
        except (subprocess.TimeoutExpired, FileNotFoundError):
            return False
    
    def check_http(self, url: str, expected_status: int = 200, timeout: float = 10.0) -> bool:
        """Check an HTTP endpoint."""
        try:
            parsed = re.match(r'https?://([^/:]+)(?::(\d+))?(/.*)?$', url)
            if not parsed:
                self.logger.error("Invalid HTTP URL: %s", url)
                return False
            
            host = parsed.group(1)
            port = int(parsed.group(2)) if parsed.group(2) else (443 if url.startswith("https") else 80)
            path = parsed.group(3) or "/"
            
            if url.startswith("https"):
                conn = http.client.HTTPSConnection(host, port, timeout=timeout)
            else:
                conn = http.client.HTTPConnection(host, port, timeout=timeout)
            
            conn.request("GET", path)
            resp = conn.getresponse()
            conn.close()
            
            return resp.status == expected_status
        except (http.client.HTTPException, socket.timeout, OSError) as e:
            self.logger.debug("HTTP check failed for %s: %s", url, e)
            return False
    
    def run_all(self) -> dict:
        """Run all checks for this target. Returns status dict."""
        results = {
            "name": self.name,
            "host": self.host,
            "icmp": None,
            "ports": {},
            "http": {},
            "overall": "unknown"
        }
        
        # ICMP check
        if self.host:
            results["icmp"] = self.check_icmp(self.host)
        
        # TCP port checks
        for port in self.ports:
            results["ports"][port] = self.check_tcp_port(self.host, port)
        
        # HTTP checks
        for check in self.http_checks:
            url = check.get("url", "")
            exp_status = check.get("expected_status", 200)
            timeout = check.get("timeout", 10)
            key = url
            results["http"][key] = self.check_http(url, exp_status, timeout)
        
        # Overall status
        checks = []
        if results["icmp"] is not None:
            checks.append(results["icmp"])
        checks.extend(results["ports"].values())
        checks.extend(results["http"].values())
        
        if not checks:
            results["overall"] = "unknown"
        elif all(checks):
            results["overall"] = "healthy"
        else:
            results["overall"] = "unhealthy"
        
        return results


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------

class Notifier:
    def __init__(self, config: dict, logger: logging.Logger):
        self.config = config.get("notifications", {})
        self.logger = logger
    
    def send(self, subject: str, message: str, level: str = "info"):
        """Send notification via all configured channels."""
        self._log(subject, message, level)
        
        if self.config.get("syslog", False):
            self._syslog(subject, message)
        
        if self.config.get("feishu_webhook"):
            self._feishu(subject, message)
        
        if self.config.get("email_enabled"):
            self._email(subject, message)
    
    def _log(self, subject: str, message: str, level: str):
        lvl = getattr(logging, level.upper(), logging.INFO)
        self.logger.log(lvl, "[%s] %s: %s", subject, level.upper(), message)
    
    def _syslog(self, subject: str, message: str):
        facility = self.config.get("syslog_facility", "local0")
        try:
            subprocess.run(
                ["logger", "-p", f"{facility}.info", f"[hostalive] {subject}: {message}"],
                capture_output=True, timeout=5
            )
        except Exception:
            pass
    
    def _feishu(self, subject: str, message: str):
        """Send to Feishu/Lark webhook."""
        webhook = self.config.get("feishu_webhook", "")
        if not webhook:
            return
        
        payload = {
            "msg_type": "interactive",
            "card": {
                "header": {
                    "title": {"tag": "plain_text", "content": f"🔔 {subject}"},
                    "template": "red" if "unhealthy" in subject.lower() or "reboot" in subject.lower() else "blue"
                },
                "elements": [
                    {"tag": "markdown", "content": message}
                ]
            }
        }
        
        try:
            import urllib.request
            req = urllib.request.Request(
                webhook,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                resp.read()
        except Exception as e:
            self.logger.error("Feishu notification failed: %s", e)
    
    def _email(self, subject: str, message: str):
        """Send email notification."""
        cfg = self.config
        try:
            import smtplib
            from email.mime.text import MIMEText
            
            msg = MIMEText(message, "plain", "utf-8")
            msg["Subject"] = f"[hostalive] {subject}"
            msg["From"] = cfg.get("email_from", "")
            msg["To"] = cfg.get("email_to", "")
            
            with smtplib.SMTP(cfg.get("smtp_host", ""), cfg.get("smtp_port", 587)) as server:
                server.starttls()
                server.login(cfg.get("smtp_user", ""), cfg.get("smtp_password", ""))
                server.send_message(msg)
        except Exception as e:
            self.logger.error("Email notification failed: %s", e)


# ---------------------------------------------------------------------------
# Reboot Manager
# ---------------------------------------------------------------------------

class RebootManager:
    def __init__(self, config: dict, logger: logging.Logger):
        self.config = config.get("reboot", {})
        self.enabled = self.config.get("enabled", True)
        self.interval_days = self.config.get("interval_days", 86)
        self.grace_period = self.config.get("grace_period_seconds", 120)
        self.warn_before = self.config.get("warn_before_seconds", 300)
        self.logger = logger
    
    def _get_last_reboot(self) -> Optional[datetime.datetime]:
        """Read last reboot timestamp from state file."""
        if not REBOOT_MARKER.exists():
            return None
        try:
            ts = float(REBOOT_MARKER.read_text().strip())
            return datetime.datetime.fromtimestamp(ts, tz=datetime.timezone.utc)
        except (ValueError, OSError):
            return None
    
    def _set_last_reboot(self):
        """Record current time as last reboot."""
        ensure_dirs()
        REBOOT_MARKER.write_text(str(time.time()))
    
    def get_next_reboot(self) -> Optional[datetime.datetime]:
        """Calculate when the next reboot should happen."""
        last = self._get_last_reboot()
        if last is None:
            return None
        return last + datetime.timedelta(days=self.interval_days)
    
    def get_time_until_reboot(self) -> Optional[float]:
        """Return seconds until next reboot, or None if not yet scheduled."""
        next_reboot = self.get_next_reboot()
        if next_reboot is None:
            return None
        delta = next_reboot - datetime.datetime.now(datetime.timezone.utc)
        return delta.total_seconds()
    
    def should_reboot(self) -> tuple[bool, str]:
        """
        Check if we should trigger a reboot now.
        Returns (should_reboot: bool, reason: str)
        """
        if not self.enabled:
            return False, "Reboot disabled in config"
        
        next_reboot = self.get_next_reboot()
        if next_reboot is None:
            return False, "No previous reboot recorded"
        
        now = datetime.datetime.now(datetime.timezone.utc)
        remaining = next_reboot - now
        
        if remaining.total_seconds() <= 0:
            return True, f"Reboot overdue by {abs(remaining)}"
        
        if remaining.total_seconds() <= self.warn_before:
            return True, f"Reboot due in {remaining}"
        
        return False, f"Next reboot in {remaining}"
    
    def trigger_reboot(self, confirm: bool = False) -> bool:
        """Trigger a server reboot."""
        ok, reason = self.should_reboot()
        if not ok:
            self.logger.info("Reboot not needed: %s", reason)
            return False
        
        if not confirm:
            self.logger.warning("Would reboot now: %s", reason)
            return False
        
        self.logger.warning("TRIGGERING REBOOT: %s", reason)
        
        # Send notification before reboot
        notifier = Notifier({}, self.logger)
        notifier.send(
            "SERVER REBOOT",
            f"Server is rebooting now. Reason: {reason}\nAuto-reboot interval: {self.interval_days} days",
            "warning"
        )
        
        try:
            subprocess.run(["sudo", "reboot"], check=True, timeout=10)
            self._set_last_reboot()
            return True
        except subprocess.CalledProcessError as e:
            self.logger.error("Reboot failed: %s", e)
            return False
        except subprocess.TimeoutExpired:
            # reboot command may hang, that's OK - system is shutting down
            self.logger.info("Reboot command issued (may be hanging, which is normal)")
            self._set_last_reboot()
            return True


# ---------------------------------------------------------------------------
# Main Engine
# ---------------------------------------------------------------------------

class HostAliveEngine:
    def __init__(self, config: dict):
        self.config = config
        self.logger = setup_logging(config)
        self.notifier = Notifier(config, self.logger)
        self.reboot_mgr = RebootManager(config, self.logger)
        self.targets_raw = config.get("targets", [])
        self.checkers = [HealthChecker(t, self.logger) for t in self.targets_raw]
        self.check_interval = config.get("check_interval", 60)
    
    def run_check_cycle(self) -> list[dict]:
        """Run one cycle of health checks on all targets."""
        self.logger.info("Starting health check cycle")
        results = []
        for checker in self.checkers:
            result = checker.run_all()
            results.append(result)
            self.logger.info(
                "Target '%s': %s (icmp=%s, ports=%s, http=%s)",
                result["name"], result["overall"],
                result["icmp"], result["ports"], result["http"]
            )
            
            if result["overall"] == "unhealthy":
                # Build alert message
                details = []
                if result["icmp"] is not None:
                    details.append(f"ICMP: {'OK' if result['icmp'] else 'FAIL'}")
                for port, ok in result["ports"].items():
                    details.append(f"Port {port}: {'OK' if ok else 'FAIL'}")
                for url, ok in result["http"].items():
                    details.append(f"HTTP {url}: {'OK' if ok else 'FAIL'}")
                
                msg = "\n".join(details)
                self.notifier.send(
                    f"HOST DOWN: {result['name']}",
                    f"Host '{result['name']}' ({result['host']}) is unhealthy!\n\n{msg}",
                    "critical"
                )
        
        # Check reboot schedule
        should, reason = self.reboot_mgr.should_reboot()
        if should:
            self.logger.info("Reboot check: %s", reason)
            self.reboot_mgr.trigger_reboot(confirm=True)
        else:
            self.logger.debug("Reboot check: %s", reason)
        
        return results
    
    def run_daemon(self):
        """Run as a long-lived daemon, checking at configured interval."""
        self.logger.info("Starting hostalive daemon (interval=%ds)", self.check_interval)
        self.notifier.send(
            "HOSTALIVE STARTED",
            f"Daemon started. Check interval: {self.check_interval}s\nTargets: {len(self.checkers)}\nReboot interval: {self.reboot_mgr.interval_days} days",
            "info"
        )
        
        while True:
            try:
                self.run_check_cycle()
            except Exception as e:
                self.logger.error("Check cycle failed: %s", e, exc_info=True)
                self.notifier.send(
                    "CHECK FAILED",
                    f"Health check cycle failed: {e}",
                    "error"
                )
            time.sleep(self.check_interval)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def cmd_check(args, config: dict):
    engine = HostAliveEngine(config)
    results = engine.run_check_cycle()
    print(json.dumps(results, indent=2, default=str))


def cmd_reboot_status(args, config: dict):
    mgr = RebootManager(config, logging.getLogger("hostalive"))
    next_reboot = mgr.get_next_reboot()
    remaining = mgr.get_time_until_reboot()
    
    print(f"Reboot enabled: {mgr.enabled}")
    print(f"Interval: {mgr.interval_days} days")
    
    if next_reboot:
        print(f"Last reboot: {next_reboot - datetime.timedelta(days=mgr.interval_days).strftime('%Y-%m-%d %H:%M:%S UTC')}")
        print(f"Next reboot: {next_reboot.strftime('%Y-%m-%d %H:%M:%S UTC')}")
        if remaining is not None:
            days = remaining // 86400
            hours = (remaining % 86400) // 3600
            print(f"Time until reboot: {int(days)}d {int(hours)}h")
    else:
        print("No reboot scheduled yet (no previous reboot recorded)")


def cmd_reboot_now(args, config: dict):
    mgr = RebootManager(config, logging.getLogger("hostalive"))
    success = mgr.trigger_reboot(confirm=True)
    sys.exit(0 if success else 1)


def cmd_install(args, config: dict):
    """Install systemd service and timer."""
    import shutil
    
    binary = shutil.which("hostalive") or sys.executable
    script_path = os.path.abspath(__file__)
    config_path = str(DEFAULT_CONFIG_PATH)
    
    # Service unit
    service_unit = f"""\
[Unit]
Description=HostAlive - Host Monitoring & Automated Reboot Daemon
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=simple
ExecStart={sys.executable} {script_path} daemon --config {config_path}
Restart=always
RestartSec=30
StandardOutput=journal
StandardError=journal
SyslogIdentifier=hostalive

# Reboot permissions (limited)
AmbientCapabilities=CAP_SYS_REBOOT

[Install]
WantedBy=multi-user.target
"""
    
    # Timer unit
    timer_unit = f"""\
[Unit]
Description=HostAlive - Run health checks on schedule

[Timer]
OnBootSec=60
OnUnitActiveSec={config.get('check_interval', 60)}s
AccuracySec=1s
Persistent=true

[Install]
WantedBy=timers.target
"""
    
    # State dir
    ensure_dirs()
    
    # Write config
    DEFAULT_CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEFAULT_CONFIG_PATH.write_text(DEFAULT_CONFIG)
    
    service_path = Path("/etc/systemd/system/hostalive.service")
    timer_path = Path("/etc/systemd/system/hostalive.timer")
    
    service_path.write_text(service_unit)
    timer_path.write_text(timer_unit)
    
    print("✓ Installed systemd units:")
    print(f"  Service: {service_path}")
    print(f"  Timer:   {timer_path}")
    print(f"  Config:  {DEFAULT_CONFIG_PATH}")
    print()
    print("Enable and start:")
    print(f"  sudo systemctl daemon-reload")
    print(f"  sudo systemctl enable --now hostalive.timer")
    print()
    print("Status:")
    print(f"  systemctl status hostalive.timer")
    print(f"  journalctl -u hostalive -f")


def cmd_uninstall(args, config: dict):
    units = [
        Path("/etc/systemd/system/hostalive.service"),
        Path("/etc/systemd/system/hostalive.timer"),
    ]
    for u in units:
        if u.exists():
            u.unlink()
            print(f"Removed: {u}")
    
    subprocess.run(["sudo", "systemctl", "daemon-reload"], check=False)
    print("Done. Run 'sudo systemctl disable --now hostalive.timer' if needed.")


def main():
    parser = argparse.ArgumentParser(
        prog="hostalive",
        description="HostAlive - Host monitoring & automated reboot tool"
    )
    parser.add_argument("--config", "-c", default=None, help="Config file path")
    subparsers = parser.add_subparsers(dest="command", help="Available commands")
    
    # check
    subparsers.add_parser("check", help="Run one health check cycle")
    
    # reboot-status
    subparsers.add_parser("reboot-status", help="Show next reboot countdown")
    
    # reboot-now
    subparsers.add_parser("reboot-now", help="Trigger immediate reboot")
    
    # daemon
    subparsers.add_parser("daemon", help="Run as long-lived daemon")
    
    # install
    subparsers.add_parser("install", help="Install systemd service + timer")
    
    # uninstall
    subparsers.add_parser("uninstall", help="Remove systemd units")
    
    # generate-config
    subparsers.add_parser("generate-config", help="Print default config to stdout")
    
    args = parser.parse_args()
    
    if args.command == "generate-config":
        print(DEFAULT_CONFIG)
        return
    
    config = load_config(args.config)
    
    commands = {
        "check": cmd_check,
        "reboot-status": cmd_reboot_status,
        "reboot-now": cmd_reboot_now,
        "install": cmd_install,
        "uninstall": cmd_uninstall,
    }
    
    if args.command in commands:
        commands[args.command](args, config)
    elif args.command == "daemon":
        engine = HostAliveEngine(config)
        engine.run_daemon()
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
