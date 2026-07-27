#!/usr/bin/env bash

set -euo pipefail

TABLE_NAME="pa_penajam_egress"
ENV_FILE="${1:-/etc/pa-penajam/production.env}"

if [ -f "$ENV_FILE" ]; then
    set -a
    # shellcheck disable=SC1090
    source "$ENV_FILE"
    set +a
fi

for command in getent python3; do
    command -v "$command" >/dev/null 2>&1 || {
        printf 'ERROR: command %s tidak tersedia.\n' "$command" >&2
        exit 1
    }
done

if [ "${EGRESS_DRY_RUN:-false}" != "true" ]; then
    command -v nft >/dev/null 2>&1 || {
        printf 'ERROR: command nft tidak tersedia.\n' >&2
        exit 1
    }
fi

if [ -z "${APP_CONTAINER_IPS:-}" ]; then
    command -v docker >/dev/null 2>&1 || {
        printf 'ERROR: docker tidak tersedia dan APP_CONTAINER_IPS belum diisi.\n' >&2
        exit 1
    }
fi

: "${APP_CONTAINER_NAME:?APP_CONTAINER_NAME wajib diisi}"
: "${EGRESS_HTTPS_HOSTS:?EGRESS_HTTPS_HOSTS wajib diisi}"
: "${EGRESS_DNS_SERVERS:?EGRESS_DNS_SERVERS wajib diisi}"

for value in "$APP_CONTAINER_NAME" "$EGRESS_HTTPS_HOSTS" "${EGRESS_SMTP_HOSTS:-}" "${EGRESS_DATABASE_HOSTS:-}"; do
    [[ "$value" != *"<SET_"* ]] || {
        printf 'ERROR: placeholder environment belum diganti: %s\n' "$value" >&2
        exit 1
    }
done

declare -a APP_V4=()
declare -a APP_V6=()
declare -a HTTPS_V4=()
declare -a HTTPS_V6=()
declare -a SMTP_V4=()
declare -a SMTP_V6=()
declare -a DB_V4=()
declare -a DB_V6=()
# shellcheck disable=SC2034
declare -a DNS_V4=()
# shellcheck disable=SC2034
declare -a DNS_V6=()

append_ip() {
    local value="$1"
    local -n v4_values="$2"
    local -n v6_values="$3"

    if [[ "$value" == *:* ]]; then
        v6_values+=("$value")
    else
        v4_values+=("$value")
    fi
}

is_public_ip() {
    python3 - "$1" <<'PY'
import ipaddress
import sys

address = ipaddress.ip_address(sys.argv[1])
raise SystemExit(0 if address.is_global else 1)
PY
}

resolve_hosts() {
    local hosts="$1"
    local v4_name="$2"
    local v6_name="$3"
    local require_public="${4:-false}"
    local host=""
    local address=""

    hosts="${hosts//,/ }"

    for host in $hosts; do
        [ -n "$host" ] || continue
        [[ "$host" != *"<SET_"* ]] || continue

        while read -r address; do
            [ -n "$address" ] || continue

            if [ "$require_public" = "true" ] && ! is_public_ip "$address"; then
                printf 'ERROR: host HTTPS %s resolve ke alamat non-publik %s.\n' "$host" "$address" >&2
                exit 1
            fi

            append_ip "$address" "$v4_name" "$v6_name"
        done < <(getent ahosts "$host" | while read -r address _; do printf '%s\n' "$address"; done | sort -u)

        if ! getent ahosts "$host" >/dev/null 2>&1; then
            printf 'ERROR: host %s tidak dapat di-resolve.\n' "$host" >&2
            exit 1
        fi
    done
}

append_cidrs() {
    local values="${1//,/ }"
    local v4_name="$2"
    local v6_name="$3"
    local value=""

    for value in $values; do
        [ -n "$value" ] || continue
        append_ip "$value" "$v4_name" "$v6_name"
    done
}

while read -r address; do
    [ -n "$address" ] || continue
    append_ip "$address" APP_V4 APP_V6
done < <(
    if [ -n "${APP_CONTAINER_IPS:-}" ]; then
        printf '%s\n' "$APP_CONTAINER_IPS" | tr ',' '\n'
    else
        docker inspect --format '{{range .NetworkSettings.Networks}}{{if .IPAddress}}{{.IPAddress}}/32{{end}} {{if .GlobalIPv6Address}}{{.GlobalIPv6Address}}/128{{end}} {{end}}' "$APP_CONTAINER_NAME" | tr ' ' '\n'
    fi
)

[ "${#APP_V4[@]}" -gt 0 ] || [ "${#APP_V6[@]}" -gt 0 ] || {
    printf 'ERROR: IP container %s tidak ditemukan.\n' "$APP_CONTAINER_NAME" >&2
    exit 1
}

resolve_hosts "$EGRESS_HTTPS_HOSTS" HTTPS_V4 HTTPS_V6 true
resolve_hosts "${EGRESS_SMTP_HOSTS:-${MAIL_HOST:-}}" SMTP_V4 SMTP_V6 false
resolve_hosts "${EGRESS_DATABASE_HOSTS:-${DB_HOST:-}}" DB_V4 DB_V6 false
append_cidrs "${EGRESS_DATABASE_CIDRS:-}" DB_V4 DB_V6
append_cidrs "$EGRESS_DNS_SERVERS" DNS_V4 DNS_V6

[ "${#HTTPS_V4[@]}" -gt 0 ] || [ "${#HTTPS_V6[@]}" -gt 0 ] || {
    printf 'ERROR: tidak ada alamat HTTPS allowlist yang berhasil di-resolve.\n' >&2
    exit 1
}

join_elements() {
    local array_name="$1"
    local -n values="$array_name"
    local joined=""
    local value=""

    for value in "${values[@]}"; do
        [ -n "$joined" ] && joined+=", "
        joined+="$value"
    done

    printf '%s' "$joined"
}

render_elements_clause() {
    local elements="$1"

    [ -n "$elements" ] && printf 'elements = { %s };' "$elements"
    return 0
}

APP_V4_ELEMENTS="$(join_elements APP_V4)"
APP_V6_ELEMENTS="$(join_elements APP_V6)"
HTTPS_V4_ELEMENTS="$(join_elements HTTPS_V4)"
HTTPS_V6_ELEMENTS="$(join_elements HTTPS_V6)"
SMTP_V4_ELEMENTS="$(join_elements SMTP_V4)"
SMTP_V6_ELEMENTS="$(join_elements SMTP_V6)"
DB_V4_ELEMENTS="$(join_elements DB_V4)"
DB_V6_ELEMENTS="$(join_elements DB_V6)"
DNS_V4_ELEMENTS="$(join_elements DNS_V4)"
DNS_V6_ELEMENTS="$(join_elements DNS_V6)"
APP_V4_CLAUSE="$(render_elements_clause "$APP_V4_ELEMENTS")"
APP_V6_CLAUSE="$(render_elements_clause "$APP_V6_ELEMENTS")"
HTTPS_V4_CLAUSE="$(render_elements_clause "$HTTPS_V4_ELEMENTS")"
HTTPS_V6_CLAUSE="$(render_elements_clause "$HTTPS_V6_ELEMENTS")"
SMTP_V4_CLAUSE="$(render_elements_clause "$SMTP_V4_ELEMENTS")"
SMTP_V6_CLAUSE="$(render_elements_clause "$SMTP_V6_ELEMENTS")"
DB_V4_CLAUSE="$(render_elements_clause "$DB_V4_ELEMENTS")"
DB_V6_CLAUSE="$(render_elements_clause "$DB_V6_ELEMENTS")"
DNS_V4_CLAUSE="$(render_elements_clause "$DNS_V4_ELEMENTS")"
DNS_V6_CLAUSE="$(render_elements_clause "$DNS_V6_ELEMENTS")"

RULES_FILE="$(mktemp)"
trap 'rm -f "$RULES_FILE"' EXIT

DELETE_EXISTING_TABLE=""
if [ "${EGRESS_DRY_RUN:-false}" != "true" ] && nft list table inet "$TABLE_NAME" >/dev/null 2>&1; then
    DELETE_EXISTING_TABLE="delete table inet $TABLE_NAME"
fi

cat > "$RULES_FILE" <<NFT
$DELETE_EXISTING_TABLE
table inet $TABLE_NAME {
    set app_v4 { type ipv4_addr; flags interval; $APP_V4_CLAUSE }
    set app_v6 { type ipv6_addr; flags interval; $APP_V6_CLAUSE }
    set https_v4 { type ipv4_addr; flags interval; $HTTPS_V4_CLAUSE }
    set https_v6 { type ipv6_addr; flags interval; $HTTPS_V6_CLAUSE }
    set smtp_v4 { type ipv4_addr; flags interval; $SMTP_V4_CLAUSE }
    set smtp_v6 { type ipv6_addr; flags interval; $SMTP_V6_CLAUSE }
    set db_v4 { type ipv4_addr; flags interval; $DB_V4_CLAUSE }
    set db_v6 { type ipv6_addr; flags interval; $DB_V6_CLAUSE }
    set dns_v4 { type ipv4_addr; flags interval; $DNS_V4_CLAUSE }
    set dns_v6 { type ipv6_addr; flags interval; $DNS_V6_CLAUSE }

    chain forward {
        type filter hook forward priority -10; policy accept;

        ip saddr @app_v4 ct state established,related accept
        ip6 saddr @app_v6 ct state established,related accept

        ip saddr @app_v4 ip daddr @dns_v4 meta l4proto { tcp, udp } th dport 53 accept
        ip6 saddr @app_v6 ip6 daddr @dns_v6 meta l4proto { tcp, udp } th dport 53 accept

        ip saddr @app_v4 ip daddr @https_v4 tcp dport 443 accept
        ip6 saddr @app_v6 ip6 daddr @https_v6 tcp dport 443 accept

        ip saddr @app_v4 ip daddr @smtp_v4 tcp dport { 25, 465, 587 } accept
        ip6 saddr @app_v6 ip6 daddr @smtp_v6 tcp dport { 25, 465, 587 } accept

        ip saddr @app_v4 ip daddr @db_v4 tcp dport { 3306, 5432 } accept
        ip6 saddr @app_v6 ip6 daddr @db_v6 tcp dport { 3306, 5432 } accept

        ip saddr @app_v4 limit rate 10/minute log prefix "pa-egress-deny " level warn
        ip6 saddr @app_v6 limit rate 10/minute log prefix "pa-egress-deny6 " level warn
        ip saddr @app_v4 drop
        ip6 saddr @app_v6 drop
    }
}
NFT

if [ "${EGRESS_DRY_RUN:-false}" = "true" ]; then
    cat "$RULES_FILE"
    exit 0
fi

nft --check --file "$RULES_FILE"
nft --file "$RULES_FILE"

printf 'Egress policy aktif untuk %s (HTTPS=%s, SMTP=%s, DB=%s).\n' \
    "$APP_CONTAINER_NAME" "${#HTTPS_V4[@]}/${#HTTPS_V6[@]}" "${#SMTP_V4[@]}/${#SMTP_V6[@]}" "${#DB_V4[@]}/${#DB_V6[@]}"