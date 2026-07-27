#!/usr/bin/env bash

set -euo pipefail
umask 077

command -v openssl >/dev/null 2>&1 || {
    printf 'ERROR: openssl tidak tersedia.\n' >&2
    exit 1
}

app_key="base64:$(openssl rand -base64 32 | tr -d '\n')"
backup_password="$(openssl rand -base64 48 | tr -d '\n')"

printf 'APP_KEY=%s\n' "$app_key"
printf 'BACKUP_ARCHIVE_PASSWORD=%s\n' "$backup_password"