#!/usr/bin/env bash

detect_trusted_proxy_cidr() {
    local connected_cidr=""
    local gateway=""

    if command -v ip >/dev/null 2>&1; then
        gateway="$(ip -o -4 route show default 2>/dev/null | while read -r _ via address _; do
            if [ "$via" = "via" ]; then
                printf '%s' "$address"
                break
            fi
        done)"

        if [ -n "$gateway" ] && is_private_ipv4 "$gateway"; then
            printf '%s/32' "$gateway"
            return 0
        fi

        connected_cidr="$(ip -o -4 route show scope link 2>/dev/null | while read -r cidr _; do
            case "$cidr" in
                */*) printf '%s' "$cidr"; break ;;
            esac
        done)"

        if [ -n "$connected_cidr" ] && is_private_ipv4 "${connected_cidr%%/*}"; then
            printf '%s' "$connected_cidr"
            return 0
        fi

    fi

    printf '127.0.0.1/32'
}

is_private_ipv4() {
    local address="$1"
    local second_octet=""

    case "$address" in
        10.*|127.*|169.254.*|192.168.*) return 0 ;;
        172.*)
            second_octet="${address#172.}"
            second_octet="${second_octet%%.*}"
            [ "$second_octet" -ge 16 ] 2>/dev/null && [ "$second_octet" -le 31 ]
            return
            ;;
        *) return 1 ;;
    esac
}

require_env() {
    local name="$1"
    local value="${!name:-}"

    if [ -z "$value" ] || [[ "$value" == *"<GENERATE_"* ]] || [[ "$value" == *"<SET_"* ]]; then
        printf '[production-env] ERROR: %s wajib diisi dengan nilai production.\n' "$name" >&2
        return 1
    fi
}

require_true() {
    local name="$1"
    [ "${!name:-}" = "true" ] || {
        printf '[production-env] ERROR: %s wajib bernilai true.\n' "$name" >&2
        return 1
    }
}

require_allowed_host() {
    local host="$1"

    case ",${OUTBOUND_HTTPS_HOSTS:-}," in
        *,"$host",*) return 0 ;;
        *)
            printf '[production-env] ERROR: host %s wajib ada di OUTBOUND_HTTPS_HOSTS.\n' "$host" >&2
            return 1
            ;;
    esac
}

url_host() {
    local url="$1"
    local authority=""

    [[ "$url" =~ ^https://([^/?#]+) ]] || return 1
    authority="${BASH_REMATCH[1]}"
    [[ "$authority" != *"@"* ]] || return 1
    authority="${authority%%:*}"
    [ -n "$authority" ] || return 1
    printf '%s' "${authority,,}"
}

prepare_runtime_environment() {
    if [ -z "${TRUSTED_PROXIES:-}" ] && [ "${TRUSTED_PROXIES_AUTO:-true}" = "true" ]; then
        TRUSTED_PROXIES="$(detect_trusted_proxy_cidr)"
        export TRUSTED_PROXIES
    fi

    if [ "${APP_ENV:-production}" != "production" ]; then
        return 0
    fi

    local failed=0
    local app_key="${APP_KEY:-}"
    local backup_password="${BACKUP_ARCHIVE_PASSWORD:-}"
    local host=""

    require_env APP_KEY || failed=1
    require_env APP_URL || failed=1
    require_env BACKUP_ARCHIVE_PASSWORD || failed=1
    require_env TRUSTED_PROXIES || failed=1
    require_env OUTBOUND_HTTPS_HOSTS || failed=1

    if [[ "$app_key" != base64:* ]] ||
        [ "$(printf '%s' "${app_key#base64:}" | base64 -d 2>/dev/null | wc -c)" -ne 32 ]; then
        printf '[production-env] ERROR: APP_KEY harus berupa base64 key 256-bit dari generator.\n' >&2
        failed=1
    fi

    [ "${APP_URL:-}" = "https://pa-penajam.go.id" ] || {
        printf '[production-env] ERROR: APP_URL harus https://pa-penajam.go.id.\n' >&2
        failed=1
    }

    [ "${APP_DEBUG:-true}" = "false" ] || {
        printf '[production-env] ERROR: APP_DEBUG wajib bernilai false.\n' >&2
        failed=1
    }

    require_true SESSION_SECURE_COOKIE || failed=1
    require_true ADMIN_REQUIRE_2FA || failed=1
    require_true SECURITY_CSP_ENABLED || failed=1
    require_true SECURITY_HSTS_ENABLED || failed=1

    if [ "${#backup_password}" -lt 48 ]; then
        printf '[production-env] ERROR: BACKUP_ARCHIVE_PASSWORD minimal 48 karakter.\n' >&2
        failed=1
    fi

    case ",${TRUSTED_PROXIES:-}," in
        *,\*,*|*,0.0.0.0/0,*|*,::/0,*)
            printf '[production-env] ERROR: TRUSTED_PROXIES tidak boleh wildcard/global CIDR.\n' >&2
            failed=1
            ;;
    esac

    if [ -z "${DB_URL:-}" ]; then
        require_env DB_HOST || failed=1
        require_env DB_DATABASE || failed=1
        require_env DB_USERNAME || failed=1
        require_env DB_PASSWORD || failed=1
    fi

    if [ "${MAIL_MAILER:-log}" = "smtp" ]; then
        require_env MAIL_HOST || failed=1
        require_env MAIL_PORT || failed=1
        require_env MAIL_USERNAME || failed=1
        require_env MAIL_PASSWORD || failed=1
        require_env BACKUP_MAIL_TO || failed=1
    fi

    if [[ "${TURNSTILE_SITE_KEY:-}" == *"<SET_"* ]] || [[ "${TURNSTILE_SECRET_KEY:-}" == *"<SET_"* ]]; then
        printf '[production-env] ERROR: placeholder Turnstile harus diganti atau kedua nilainya dikosongkan.\n' >&2
        failed=1
    fi

    if { [ -n "${TURNSTILE_SITE_KEY:-}" ] && [ -z "${TURNSTILE_SECRET_KEY:-}" ]; } ||
        { [ -z "${TURNSTILE_SITE_KEY:-}" ] && [ -n "${TURNSTILE_SECRET_KEY:-}" ]; }; then
        printf '[production-env] ERROR: TURNSTILE_SITE_KEY dan TURNSTILE_SECRET_KEY harus diisi berpasangan.\n' >&2
        failed=1
    fi

    if [ -n "${TURNSTILE_SITE_KEY:-}" ]; then
        require_allowed_host challenges.cloudflare.com || failed=1
    fi

    for url in "${ARK_BASE_URL:-}" "${MEGANOVA_BASE_URL:-}" "${EMERGENT_LLM_BASE_URL:-}"; do
        [ -n "$url" ] || continue
        host="$(url_host "$url")" || {
            printf '[production-env] ERROR: base URL provider tidak valid: %s\n' "$url" >&2
            failed=1
            continue
        }
        require_allowed_host "$host" || failed=1
    done

    [ "$failed" -eq 0 ] || return 1
    printf '[production-env] Environment production tervalidasi; trusted proxy: %s\n' "$TRUSTED_PROXIES"
}