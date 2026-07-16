#!/bin/bash
# =============================================================================
# hostalive installer
# One-click setup: copies files, creates systemd units, starts services
# Usage: sudo bash install.sh
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_DIR="/etc/hostalive"
STATE_DIR="/var/lib/hostalive"
LOG_DIR="/var/log/hostalive"
INSTALL_DIR="/opt/hostalive"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()  { echo -e "${GREEN}[+]${NC} $1"; }
warn()  { echo -e "${YELLOW}[!]${NC} $1"; }
error() { echo -e "${RED}[-]${NC} $1" >&2; }

# Check root
if [[ $EUID -ne 0 ]]; then
   error "This script must be run as root (use sudo)"
   exit 1
fi

info "=== HostAlive Installer ==="
info ""

# 1. Install Python dependencies
info "Checking Python3..."
if ! command -v python3 &>/dev/null; then
    error "python3 not found. Please install Python 3.8+"
    exit 1
fi
info "Python3: $(python3 --version)"

# Check PyYAML
if ! python3 -c "import yaml" 2>/dev/null; then
    warn "PyYAML not found, installing..."
    pip3 install pyyaml 2>/dev/null || \
    apt-get install -y python3-yaml 2>/dev/null || \
    yum install -y python3-pyyaml 2>/dev/null || \
    error "Failed to install PyYAML. Please install manually: pip3 install pyyaml"
fi
info "PyYAML: OK"

# 2. Create directories
info "Creating directories..."
mkdir -p "$CONFIG_DIR" "$STATE_DIR" "$LOG_DIR" "$INSTALL_DIR"

# 3. Copy files
info "Installing files..."
cp "$SCRIPT_DIR/hostalive.py" "$INSTALL_DIR/hostalive.py"
cp "$SCRIPT_DIR/config.yaml" "$CONFIG_DIR/config.yaml"
cp "$SCRIPT_DIR/install.sh" "$INSTALL_DIR/install.sh" 2>/dev/null || true

# 4. Create systemd service
info "Creating systemd service..."
cat > /etc/systemd/system/hostalive.service << 'SERVICE'
[Unit]
Description=HostAlive - Host Monitoring & Automated Reboot Daemon
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 /opt/hostalive/hostalive.py daemon --config /etc/hostalive/config.yaml
Restart=always
RestartSec=30
StandardOutput=journal
StandardError=journal
SyslogIdentifier=hostalive
Environment="PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

[Install]
WantedBy=multi-user.target
SERVICE

# 5. Create systemd timer
info "Creating systemd timer..."
cat > /etc/systemd/system/hostalive.timer << 'TIMER'
[Unit]
Description=HostAlive - Run health checks on schedule

[Timer]
OnBootSec=60
OnUnitActiveSec=60s
AccuracySec=1s
Persistent=true

[Install]
WantedBy=timers.target
TIMER

# Also create a periodic check timer for the daemon mode
cat > /etc/systemd/system/hostalive-check.timer << 'CHECKTIMER'
[Unit]
Description=HostAlive Periodic Health Check Timer

[Timer]
OnBootSec=120
OnUnitActiveSec=60s
AccuracySec=1s
Persistent=true

[Install]
WantedBy=timers.target
CHECKTIMER

cat > /etc/systemd/system/hostalive-check.service << 'CHECKSVC'
[Unit]
Description=HostAlive Single Health Check
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /opt/hostalive/hostalive.py check --config /etc/hostalive/config.yaml
StandardOutput=journal
StandardError=journal
SyslogIdentifier=hostalive-check
CHECKSVC

# 6. Enable and start
info "Enabling and starting services..."
systemctl daemon-reload
systemctl enable --now hostalive.service
systemctl enable --now hostalive.timer

info ""
info "=== Installation Complete ==="
info ""
info "Services:"
info "  Service: hostalive.service  (long-lived daemon)"
info "  Timer:   hostalive.timer    (periodic health checks)"
info ""
info "Commands:"
info "  systemctl status hostalive.service"
info "  journalctl -u hostalive -f"
info "  hostalive reboot-status"
info "  hostalive check"
info ""
info "Config:    /etc/hostalive/config.yaml"
info "Binary:    /opt/hostalive/hostalive.py"
info "State:     /var/lib/hostalive/"
info "Logs:      /var/log/hostalive/"
info ""
warn "IMPORTANT: Edit /etc/hostalive/config.yaml to configure your targets!"
warn "Set your Feishu webhook URL for notifications."
warn ""
warn "Reboot interval is 86 days. Adjust in config.yaml under 'reboot.interval_days'"
