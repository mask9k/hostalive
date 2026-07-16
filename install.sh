#!/bin/bash
# =============================================================================
# hostalive installer
# One-click setup: copies files, creates supervisor/systemd units, starts service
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

# 1. Find Python3
PYTHON3=$(which python3 2>/dev/null || which python3.12 2>/dev/null || which python3.11 2>/dev/null || echo "")
if [[ -z "$PYTHON3" ]]; then
    # Try common locations
    for p in /opt/mamba/bin/python3 /opt/conda/bin/python3 /usr/bin/python3; do
        if [[ -x "$p" ]]; then
            PYTHON3="$p"
            break
        fi
    done
fi

if [[ -z "$PYTHON3" ]]; then
    error "python3 not found. Please install Python 3.8+"
    exit 1
fi
info "Python3: $PYTHON3 ($($PYTHON3 --version 2>&1))"

# 2. Check/install PyYAML
if ! $PYTHON3 -c "import yaml" 2>/dev/null; then
    warn "PyYAML not found, installing..."
    $PYTHON3 -m pip install pyyaml 2>/dev/null || \
    apt-get install -y python3-yaml 2>/dev/null || \
    yum install -y python3-pyyaml 2>/dev/null || \
    error "Failed to install PyYAML. Please install manually: pip3 install pyyaml"
fi
info "PyYAML: OK"

# 3. Create directories
info "Creating directories..."
mkdir -p "$CONFIG_DIR" "$STATE_DIR" "$LOG_DIR" "$INSTALL_DIR"

# 4. Copy files
info "Installing files..."
cp "$SCRIPT_DIR/hostalive.py" "$INSTALL_DIR/hostalive.py"
cp "$SCRIPT_DIR/config.yaml" "$CONFIG_DIR/config.yaml" 2>/dev/null || true
cp "$SCRIPT_DIR/install.sh" "$INSTALL_DIR/install.sh" 2>/dev/null || true

# 5. Detect init system and install appropriate service
info "Detecting init system..."

if systemctl list-unit-files &>/dev/null 2>&1; then
    # systemd available
    info "Detected: systemd"
    
    cat > /etc/systemd/system/hostalive.service << SVCEOF
[Unit]
Description=HostAlive - Host Monitoring & Automated Reboot Daemon
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml daemon
Restart=always
RestartSec=30
StandardOutput=journal
StandardError=journal
SyslogIdentifier=hostalive
Environment="PATH=/opt/mamba/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

[Install]
WantedBy=multi-user.target
SVCEOF

    cat > /etc/systemd/system/hostalive.timer << TMREOF
[Unit]
Description=HostAlive - Run health checks on schedule

[Timer]
OnBootSec=60
OnUnitActiveSec=60s
AccuracySec=1s
Persistent=true

[Install]
WantedBy=timers.target
TMREOF

    systemctl daemon-reload
    systemctl enable --now hostalive.service 2>/dev/null || true
    systemctl enable --now hostalive.timer 2>/dev/null || true
    info "systemd service enabled and started"

elif supervisord --version &>/dev/null 2>&1; then
    # supervisor available
    info "Detected: supervisord"
    
    cat > /etc/supervisor/conf.d/hostalive.conf << SUPEOF
[program:hostalive]
command=${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml daemon
directory=${INSTALL_DIR}
autostart=true
autorestart=true
startsecs=5
startretries=3
stopwaitsecs=10
stopsig=TERM
stdout_logfile=${LOG_DIR}/hostalive.stdout.log
stdout_logfile_maxbytes=10MB
stdout_logfile_backups=5
stderr_logfile=${LOG_DIR}/hostalive.stderr.log
stderr_logfile_maxbytes=10MB
stderr_logfile_backups=5
environment=PATH="/opt/mamba/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
SUPEOF

    # Reload supervisor
    if supervisorctl -c /etc/supervisor/supervisord.conf reread 2>/dev/null; then
        supervisorctl -c /etc/supervisor/supervisord.conf update 2>/dev/null
        sleep 3
        info "supervisor service started"
    else
        warn "Could not reload supervisor (may need manual restart)"
    fi
else
    warn "No systemd or supervisord found. Install one to auto-start hostalive."
    warn "You can manually run: ${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml daemon"
fi

info ""
info "=== Installation Complete ==="
info ""
info "Configuration:  ${CONFIG_DIR}/config.yaml"
info "Binary:         ${INSTALL_DIR}/hostalive.py"
info "State:          ${STATE_DIR}/"
info "Logs:           ${LOG_DIR}/"
info ""
info "Commands:"
info "  ${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml check"
info "  ${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml reboot-status"
info "  ${PYTHON3} ${INSTALL_DIR}/hostalive.py --config ${CONFIG_DIR}/config.yaml reboot-now"
info ""
warn "IMPORTANT: Edit ${CONFIG_DIR}/config.yaml to configure your targets!"
warn "Set your Feishu webhook URL for notifications."
warn ""
warn "Reboot interval is 86 days. Adjust in config.yaml under 'reboot.interval_days'"
