<div align="center">

<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />

<h1>HostAlive</h1>

<p>Host monitoring &amp; automated reboot daemon<br>
<strong>Health checks + 86-day auto-reboot + systemd/Docker support</strong>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.8+](https://img.shields.io/badge/python-3.8+-blue.svg)](https://www.python.org/downloads/)
[![Systemd](https://img.shields.io/badge/systemd-enabled-green.svg)](https://systemd.io/)

</div>

---

## Features

- **Health Monitoring** — ICMP ping, TCP port checks, HTTP endpoint checks
- **Automated Reboot** — Schedule server reboot every N days (default: 86 days)
- **Notifications** — Feishu/Lark webhook, SMTP email, syslog
- **Systemd Integration** — Auto-start on boot, auto-restart on crash
- **Docker Support** — Run as a container with `restart: always`
- **Zero Dependencies** — Pure Python 3, only `pyyaml` needed

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  HostAlive                       │
├──────────────┬──────────────┬───────────────────┤
│  Health      │  Reboot      │  Notification     │
│  Checker     │  Manager     │  Engine           │
│              │              │                   │
│ • ICMP Ping  │ • 86-day     │ • Feishu Webhook  │
│ • TCP Ports  │   interval   │ • SMTP Email      │
│ • HTTP URL   │ • Grace      │ • Syslog          │
│              │   period     │                   │
└──────┬───────┴──────┬───────┴────────┬──────────┘
       │              │               │
       └──────────────┼───────────────┘
                      │
              ┌───────▼───────┐
              │   systemd     │
              │   timer +     │
              │   service     │
              └───────────────┘
```

## Quick Start

### Method 1: Direct Installation (Recommended)

```bash
# Clone the repo
git clone https://github.com/mask9k/hostalive.git
cd hostalive

# Install (requires root)
sudo bash install.sh

# Edit config
sudo nano /etc/hostalive/config.yaml

# Restart to apply
sudo systemctl restart hostalive

# Check status
sudo systemctl status hostalive
journalctl -u hostalive -f
```

### Method 2: Docker

```bash
# Clone and configure
git clone https://github.com/mask9k/hostalive.git
cd hostalive
nano config.yaml  # Edit your targets

# Start
docker compose up -d

# Check logs
docker compose logs -f hostalive
```

### Method 3: Manual

```bash
# Install PyYAML
pip3 install pyyaml

# Copy files manually
sudo cp hostalive.py /opt/hostalive/hostalive.py
sudo mkdir -p /etc/hostalive /var/lib/hostalive /var/log/hostalive
sudo cp config.yaml /etc/hostalive/config.yaml

# Create systemd units (see install.sh for unit definitions)
sudo bash install.sh
```

## Configuration

Edit `/etc/hostalive/config.yaml`:

```yaml
# Targets to monitor
targets:
  - name: "My Server"
    host: "127.0.0.1"
    ports:
      - 22
      - 443
    http_checks:
      - url: "http://127.0.0.1/health"
        expected_status: 200
        timeout: 10

# Check interval in seconds
check_interval: 60

# Reboot settings
reboot:
  enabled: true
  interval_days: 86        # <-- Change this value
  grace_period_seconds: 120
  warn_before_seconds: 300

# Notifications
notifications:
  feishu_webhook: "https://open.feishu.cn/open-apis/bot/v2/hook/YOUR_HOOK_ID"
  syslog: true

# Logging
logging:
  level: "INFO"
  file: "/var/log/hostalive/hostalive.log"
```

## CLI Commands

```bash
# Run a single health check cycle
python3 hostalive.py check

# Show next reboot countdown
python3 hostalive.py reboot-status

# Trigger immediate reboot (requires sudo)
python3 hostalive.py reboot-now

# Run as daemon
python3 hostalive.py daemon

# Generate default config
python3 hostalive.py generate-config > config.yaml

# Install systemd units
python3 hostalive.py install

# Uninstall systemd units
python3 hostalive.py uninstall
```

## How the 86-Day Reboot Works

```
Day 0:  Server boots → hostalive starts (systemd/docker)
        Last reboot timestamp: Day 0

Day 0-85:  Health checks run every 60s
           Reboot check: "next reboot in X days" → skip

Day 86:  Health check runs
         Reboot check: "time is up" → TRIGGER REBOOT
         Notification sent (Feishu/email/syslog)
         Server reboots

Day 86+:  Docker/systemd auto-restores hostalive
          Last reboot timestamp: Day 86
          Next reboot: Day 86 + 86 = Day 172
          Cycle continues indefinitely
```

**Key guarantees:**
1. ✅ Every 86 days the server auto-restarts
2. ✅ Docker `restart: always` ensures containers come back up
3. ✅ systemd `Restart=always` ensures hostalive daemon comes back up
4. ✅ State file (`/var/lib/hostalive/last_reboot_date`) persists across reboots
5. ✅ Zero manual intervention needed

## File Layout

```
/etc/hostalive/      # Configuration
  config.yaml
/opt/hostalive/      # Application
  hostalive.py
/var/lib/hostalive/  # State (reboot timestamps)
  last_reboot_date
/var/log/hostalive/  # Logs
  hostalive.log
```

## Systemd Units

Two units are created:

- **hostalive.service** — Long-lived daemon, `Restart=always`
- **hostalive.timer** — Periodic health check trigger (backup)

Both survive reboots and auto-start on boot.

## License

MIT License — see [LICENSE](LICENSE) file.
