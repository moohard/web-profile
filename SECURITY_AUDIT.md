# Security Audit

Tanggal audit: 26 Juli 2026  
Cakupan: Laravel backend, React/Inertia frontend, autentikasi/otorisasi, input dan upload, konfigurasi, secrets, serta dependency terkunci.

## Ringkasan

Project sudah memiliki fondasi keamanan yang baik: CSRF bawaan Laravel, Fortify dengan rate limit, 2FA admin, policy/permission, sanitasi HTML, pembatasan tipe upload, audit log, CSP nonce, HSTS, dan backup privat. Tidak ditemukan secret aktif yang tersimpan di Git maupun dependency produksi dengan advisory yang diketahui.

## Temuan dan Perbaikan

| Severity | Temuan | Status |
|---|---|---|
| High | URL provider AI dapat diarahkan ke host lokal/private sehingga admin yang disusupi dapat memicu SSRF | Diperbaiki berlapis: HTTPS + exact-host allowlist, DNS/IP private ditolak, redirect dimatikan, dan nftables egress allowlist tersedia |
| Medium | Validasi tautan CMS tidak konsisten; beberapa skema non-web dapat lolos dan menjadi tautan berbahaya | Diperbaiki: aturan `SafeUrl` terpusat hanya menerima path relatif atau HTTP/HTTPS |
| Medium | Proxy dipercaya secara global sehingga header forwarded dapat dipalsukan bila aplikasi dapat diakses tanpa ingress | Diperbaiki: proxy kini wajib diatur eksplisit lewat `TRUSTED_PROXIES` |
| Medium | Host header belum dibatasi | Diperbaiki: host dibatasi sesuai host `APP_URL` |
| Medium | Payload AI admin tidak memiliki batas ukuran yang memadai | Diperbaiki: prompt dan hasil terjemahan dibatasi 50–100 KB |
| Low | FAQ AI belum memakai anti-spam bersama | Diperbaiki: honeypot, time trap, dan Turnstile opsional diterapkan |
| Low | Header isolasi lintas-origin belum lengkap | Diperbaiki: COOP dan CORP ditambahkan; HSTS memakai preload |
| Low | `brace-expansion` memiliki advisory DoS pada dependency tooling development | Risiko residual: tidak masuk bundle/runtime produksi dan tidak menerima input pengguna; belum dipaksa ke major version karena berpotensi merusak ESLint |

## Dependency dan Secret Scan

- Dependency produksi npm: 0 advisory (`npm audit --omit=dev`).
- Composer lock: 0 advisory pada 172 paket yang diperiksa melalui OSV.
- Seluruh lockfile npm + Composer: satu advisory pada dependency development `brace-expansion`.
- Secret scan: tidak menemukan API key, password, private key, atau file `.env` yang dilacak Git.

## Konfigurasi Wajib

- Tetapkan `APP_URL` ke origin HTTPS kanonis aplikasi.
- Tetapkan `TRUSTED_PROXIES` ke IP/CIDR ingress atau reverse proxy; jangan gunakan `*` kecuali jaringan aplikasi benar-benar terisolasi.
- Aktifkan `SESSION_SECURE_COOKIE=true` pada production HTTPS.
- Isi `BACKUP_ARCHIVE_PASSWORD` dengan secret kuat agar arsip database terenkripsi.
- Aktifkan Cloudflare Turnstile untuk form publik bila trafik spam meningkat.

Status implementasi production:

- Template aman: `/app/deploy/production.env.example`.
- Fail-fast startup dan trusted proxy auto-detection: `/app/deploy/security/prepare-runtime-env.sh`.
- Generator secret tanpa menyimpan secret ke Git: `/app/deploy/security/generate-production-secrets.sh`.
- Network egress control nftables + DNS refresh timer: `/app/deploy/security/install-egress-control.sh`.
- Panduan VPS/Nginx/Caddy: `/app/deploy/PRODUCTION_SECURITY.md`.

## Risiko Residual

- Egress nftables harus diaktifkan pada VPS agar pertahanan DNS rebinding berlaku di lapisan jaringan; kode repository tidak dapat mengubah firewall host tanpa akses root VPS.
- Dokumen DOC/XLS yang diunggah dapat membawa macro bagi pengguna yang mengunduhnya. File tidak dieksekusi server, tetapi antivirus/CDR eksternal disarankan bila sumber dokumen tidak sepenuhnya tepercaya.
- Backup dibuat sinkron dari request admin dan dapat membebani worker. Pindahkan ke queue terisolasi bila ukuran data membesar.