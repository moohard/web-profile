#!/usr/bin/env bash

set -euo pipefail

[ "$(id -u)" -eq 0 ] || {
    printf 'ERROR: jalankan installer sebagai root.\n' >&2
    exit 1
}

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="/etc/pa-penajam/production.env"

[ -f "$ENV_FILE" ] || {
    printf 'ERROR: salin deploy/production.env.example ke %s dan isi seluruh placeholder terlebih dahulu.\n' "$ENV_FILE" >&2
    exit 1
}

command -v nft >/dev/null 2>&1 || {
    printf 'ERROR: nftables belum terpasang. Jalankan: apt-get install nftables\n' >&2
    exit 1
}

install -m 0750 "$SCRIPT_DIR/apply-egress-policy.sh" /usr/local/sbin/pa-penajam-egress
install -m 0644 "$SCRIPT_DIR/pa-penajam-egress.service" /etc/systemd/system/pa-penajam-egress.service
install -m 0644 "$SCRIPT_DIR/pa-penajam-egress.timer" /etc/systemd/system/pa-penajam-egress.timer

chmod 0600 "$ENV_FILE"
systemctl daemon-reload
systemctl enable --now nftables.service
systemctl enable --now pa-penajam-egress.timer
systemctl start pa-penajam-egress.service

printf 'Egress control aktif. Pantau deny: journalctl -k -g pa-egress-deny\n'