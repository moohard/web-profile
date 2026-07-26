#!/usr/bin/env bash
# =============================================================================
# Entrypoint container production — papenajam-web
# Menjalankan 4 proses secara paralel dengan trap & logging:
#   1. node bootstrap/ssr/ssr.js      (Inertia SSR server, port 13714)
#   2. php-fpm / octane /artisan serve (web server utama, port 8000)
#   3. php artisan queue:work           (worker queue database)
#   4. php artisan schedule:work        (scheduler harian)
# Semua proses di-restart otomatis bila crash.
# Container dianggap healthy selama web server merespons /up.
# =============================================================================
# Catatan: Nixpacks Laravel preset menyediakan `php` server (development-grade).
# Untuk produksi high-traffic, ganti ke FrankenPHP/Octane (lihat DEPLOY-coolify.md).
# =============================================================================

set -e
set -u

# Derive trusted proxy dari network container dan validasi semua environment
# production sebelum Laravel membaca/cache konfigurasi.
# shellcheck source=deploy/security/prepare-runtime-env.sh
source /app/deploy/security/prepare-runtime-env.sh
prepare_runtime_environment || exit 1

# ---------- Log helper ----------
log() { printf '[%s] [start.sh] %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*"; }

# ---------- Track child PIDs untuk cleanup ----------
declare -a CHILD_PIDS=()

cleanup() {
    log "Menerima sinyal shutdown, menghentikan semua proses..."
    for pid in "${CHILD_PIDS[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            kill -TERM "$pid" 2>/dev/null || true
        fi
    done
    sleep 3
    for pid in "${CHILD_PIDS[@]}"; do
        kill -KILL "$pid" 2>/dev/null || true
    done
    exit 0
}
trap cleanup SIGTERM SIGINT SIGQUIT

# ---------- 0. Sanity checks ----------
[ -z "${APP_KEY:-}" ] && log "WARNING: APP_KEY belum di-set. Jalankan 'php artisan key:generate'."
[ -z "${DB_HOST:-}" ] && [ -z "${DB_URL:-}" ] && log "WARNING: DB_HOST/DB_URL belum di-set — koneksi database akan gagal."

# ---------- 1. Pastikan storage/bootstrap writable ----------
mkdir -p storage/framework/{sessions,views,cache,data}
mkdir -p storage/logs bootstrap/cache
chmod -R u+rwX storage bootstrap/cache

# ---------- 2. Storage symlink (public/storage -> storage/app/public) ----------
# Idempoten: hanya bikin symlink kalau belum ada
if [ ! -L public/storage ]; then
    log "Membuat storage symlink..."
    php artisan storage:link || true
fi

# ---------- 3. Optimisasi config sekali lagi (env vars Coolify sudah masuk) ----------
log "Re-cache config dengan env Coolify terbaru..."
php artisan config:cache 2>/dev/null || true
php artisan route:cache 2>/dev/null || true
php artisan event:cache 2>/dev/null || true

# ---------- 4. Migrasi database ----------
# --force karena di environment non-interactive.
# --isolated supaya aman kalau ada multiple replicas start bersamaan.
log "Menjalankan migrasi database..."
if ! php artisan migrate --force --isolated; then
    log "ERROR: migrasi gagal. Database mungkin belum siap atau koneksi salah."
    log "Lanjut start web server agar bisa di-debug via /up."
fi

# ---------- 5. Seeder awal (hanya kalau tabel users kosong) ----------
# Dipakai pertama kali deploy untuk bikin admin default.
if php artisan tinker --execute "echo \\App\\Models\\User::count() === 0 ? 'EMPTY' : 'SEEDED';" 2>/dev/null | grep -q '^EMPTY$'; then
    log "Database kosong — menjalankan seeder awal..."
    php artisan db:seed --force --class=RolePermissionSeeder 2>/dev/null || true
    php artisan db:seed --force --class=AdminUserSeeder 2>/dev/null || true
    log "Seeder awal selesai."
fi

# ---------- 6. Clear stale cache dari build ----------
php artisan view:clear 2>/dev/null || true

# ---------- 7. Jalankan SSR Node server (background) ----------
# Inertia SSR default listen di 127.0.0.1:13714 (lihat config/inertia.php).
# Pastikan file bundle ada sebelum start.
SSR_BUNDLE="bootstrap/ssr/ssr.js"
if [ -f "$SSR_BUNDLE" ]; then
    log "Memulai Inertia SSR server (node $SSR_BUNDLE)..."
    (
        while true; do
            node "$SSR_BUNDLE"
            EXIT_CODE=$?
            log "SSR exit code=$EXIT_CODE, restart dalam 2 detik..."
            sleep 2
        done
    ) &
    CHILD_PIDS+=("$!")
else
    log "WARNING: SSR bundle tidak ditemukan ($SSR_BUNDLE). SSR dimatikan, halaman akan di-render client-side."
fi

# Beri SSR server kesempatan binding port
sleep 2

# ---------- 8. Queue worker (background) ----------
# Driver default: database (lihat .env.example). Worker ini memproses:
#   - media conversions (spatie/laravel-medialibrary)
#   - job lain yang dipanggil via dispatch()
(
    while true; do
        php artisan queue:work --tries=3 --backoff=10 --max-time=3600 --sleep=3
        log "Queue worker exit, restart dalam 3 detik..."
        sleep 3
    done
) &
CHILD_PIDS+=("$!")

# ---------- 9. Scheduler (background) ----------
# routes/console.php: schedule sitemap:generate dailyAt('00:00').
# schedule:work lebih ringan daripada cron + schedule:run.
(
    while true; do
        php artisan schedule:work --no-interaction
        log "Scheduler exit, restart dalam 3 detik..."
        sleep 3
    done
) &
CHILD_PIDS+=("$!")

# ---------- 10. Web server utama (foreground) ----------
# Nixpacks Laravel preset memakai `php artisan serve` atau php-fpm tergantung versi.
# Kita pakai artisan serve pada PORT (Coolify inject via env, default 8000).
export PORT="${PORT:-8000}"
export HOST="${HOST:-0.0.0.0}"
log "Memulai Laravel web server di ${HOST}:${PORT}..."

# foreground — biar container tetap hidup selama web server jalan
php artisan serve --host="${HOST}" --port="${PORT}" &
WEB_PID=$!
CHILD_PIDS+=("$WEB_PID")

log "Semua proses start. Web PID=$WEB_PID. Menunggu..."

# ---------- 11. Tunggu sampai web server exit, lalu propagate ----------
wait "$WEB_PID"
EXIT=$?
log "Web server exit dengan kode $EXIT. Menghentikan sisanya..."
cleanup
