<div align="center">

<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />

<h1>HostAlive</h1>

<p>Host monitoring &amp; automated reboot daemon<br>
<strong>Health checks + 86-day auto-reboot + systemd/supervisor/Docker support</strong>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.8+](https://img.shields.io/badge/python-3.8+-blue.svg)](https://www.python.org/downloads/)

</div>

---

## Features

- **Health Monitoring** — ICMP ping, TCP port checks, HTTP endpoint checks
- **Automated Reboot** — Schedule server reboot every N days (default: 86 days)
- **Notifications** — Feishu/Lark webhook, SMTP email, syslog
- **Auto-Start** — systemd service/timer, supervisord, or Docker `restart: always`
- **Zero Intervention** — Full cycle: check → reboot → restart → check again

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
              │   Auto-Start  │
              │  systemd/     │
              │  supervisor/  │
              │  Docker       │
              └───────────────┘
```

## Quick Start

### Method 1: One-Click Install (Recommended)

```bash
git clone https://github.com/mask9k/hostalive.git
cd hostalive
sudo bash install.sh
sudo nano /etc/hostalive/config.yaml   # Edit your targets
sudo systemctl restart hostalive        # Or supervisorctl restart hostalive
```

### Method 2: Docker

```bash
git clone https://github.com/mask9k/hostalive.git
cd hostalive
nano config.yaml                          # Edit your targets
docker compose up -d
docker compose logs -f hostalive
```

### Method 3: Manual

```bash
pip3 install pyyaml
sudo cp hostalive.py /opt/hostalive/
sudo mkdir -p /etc/hostalive /var/lib/hostalive /var/log/hostalive
sudo cp config.yaml /etc/hostalive/
sudo python3 /opt/hostalive/hostalive.py --config /etc/hostalive/config.yaml daemon
```

## Configuration

Edit `/etc/hostalive/config.yaml`:

```yaml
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

check_interval: 60

reboot:
  enabled: true
  interval_days: 86        # <-- Change this value
  grace_period_seconds: 120
  warn_before_seconds: 300

notifications:
  feishu_webhook: "https://open.feishu.cn/open-apis/bot/v2/hook/YOUR_HOOK_ID"
  syslog: true

logging:
  level: "INFO"
  file: "/var/log/hostalive/hostalive.log"
```

## CLI Commands

```bash
# Run a single health check cycle
python3 hostalive.py --config /etc/hostalive/config.yaml check

# Show next reboot countdown
python3 hostalive.py --config /etc/hostalive/config.yaml reboot-status

# Trigger immediate reboot (requires sudo)
python3 hostalive.py --config /etc/hostalive/config.yaml reboot-now

# Run as daemon
python3 hostalive.py --config /etc/hostalive/config.yaml daemon

# Generate default config
python3 hostalive.py generate-config > config.yaml
```

## How the 86-Day Reboot Works

```
Day 0:  Server boots → hostalive starts (systemd/supervisor/Docker)
        Last reboot timestamp: Day 0

Day 0-85:  Health checks run every 60s
           Reboot check: "next reboot in X days" → skip

Day 86:  Health check runs
         Reboot check: "time is up" → TRIGGER REBOOT
         Notification sent (Feishu/email/syslog)
         Server reboots

Day 86+:  Docker/supervisor/systemd auto-restores hostalive
          Last reboot timestamp: Day 86
          Next reboot: Day 86 + 86 = Day 172
          Cycle continues indefinitely
```

**Key guarantees:**
1. ✅ Every 86 days the server auto-restarts
2. ✅ Docker `restart: always` / supervisor `autorestart=true` / systemd `Restart=always` ensures hostalive comes back up
3. ✅ State file (`/var/lib/hostalive/last_reboot_date`) persists across reboots
4. ✅ Zero manual intervention needed

## File Layout

```
/etc/hostalive/      # Configuration
  config.yaml
/opt/hostalive/      # Application
  hostalive.py
  install.sh
/var/lib/hostalive/  # State (reboot timestamps)
  last_reboot_date
/var/log/hostalive/  # Logs
  hostalive.log
  hostalive.stdout.log
  hostalive.stderr.log
```

## Init System Support

| System | Unit Files | Auto-Start | Auto-Restart |
|--------|-----------|------------|--------------|
| systemd | `.service` + `.timer` | `WantedBy=multi-user.target` | `Restart=always` |
| supervisord | `conf.d/hostalive.conf` | `autostart=true` | `autorestart=true` |
| Docker | `docker-compose.yml` | `restart: always` | `restart: always` |

`install.sh` auto-detects the init system and sets up the appropriate service.

## License

MIT License — see [LICENSE](LICENSE) file.
