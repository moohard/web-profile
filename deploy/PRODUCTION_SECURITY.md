# Production Security — VPS + Nginx/Caddy

Dokumen ini menerapkan checklist production untuk `https://pa-penajam.go.id` dan membatasi koneksi keluar container aplikasi dengan allowlist nftables.

## 1. Siapkan Environment Production

```bash
sudo install -d -m 0750 /etc/pa-penajam
sudo install -m 0600 deploy/production.env.example /etc/pa-penajam/production.env
sudo deploy/security/generate-production-secrets.sh
sudoedit /etc/pa-penajam/production.env
```

Salin output generator ke `APP_KEY` dan `BACKUP_ARCHIVE_PASSWORD`. Output secret hanya ditampilkan sekali dan **tidak** disimpan dalam repository.

Isi seluruh placeholder berikut:

- Database: host, nama database, username, password.
- SMTP: host, username, password, dan email tujuan backup.
- Turnstile: isi site/secret key berpasangan, atau kosongkan keduanya.
- `APP_CONTAINER_NAME`: nama container aplikasi dari `docker ps`.
- Bila database ada di network Docker dan hostname-nya tidak dapat di-resolve dari host, kosongkan `EGRESS_DATABASE_HOSTS` dan isi `EGRESS_DATABASE_CIDRS` dengan subnet database.
- Sesuaikan `EGRESS_DNS_SERVERS` dengan resolver production. Default menggunakan resolver publik Cloudflare.

Jangan mengisi `TRUSTED_PROXIES` manual kecuali deteksi otomatis tidak cocok. Startup hanya menerima gateway/subnet RFC1918 atau loopback; alamat link-local `169.254.0.0/16` dan subnet publik ditolak. Bila bridge private tidak ditemukan, hanya `127.0.0.1/32` yang dipercaya.

## 2. Nginx Reverse Proxy

Pastikan port aplikasi tidak dibuka ke internet dan Nginx mengirim header berikut:

```nginx
location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Untuk Caddy, `reverse_proxy 127.0.0.1:8000` sudah mengelola forwarded headers; jangan expose port container secara publik.

## 3. Aktifkan Network Egress Control

Script membatasi container aplikasi ke:

- HTTPS/443: host AI, Turnstile, dan layanan HTTPS eksplisit.
- SMTP: host email pada port 25/465/587.
- Database: host/CIDR database pada port 3306/5432.
- DNS/53: hanya resolver yang tercantum.

```bash
sudo apt-get update
sudo apt-get install -y nftables
sudo deploy/security/install-egress-control.sh
sudo systemctl status pa-penajam-egress.timer
sudo nft list table inet pa_penajam_egress
```

Timer me-refresh hasil DNS setiap 60 detik dan mengganti tabel secara atomik. Host HTTPS yang resolve ke private/reserved IP ditolak.

## 4. Verifikasi

```bash
# Konfigurasi aplikasi
docker exec <container> php artisan about --only=environment
curl -I https://pa-penajam.go.id

# Egress yang diizinkan
docker exec <container> curl -fsS https://challenges.cloudflare.com/ >/dev/null

# Egress yang wajib diblokir
docker exec <container> curl --max-time 5 http://169.254.169.254/ || true
docker exec <container> curl --max-time 5 https://example.com/ || true

# Log deny
sudo journalctl -k -g pa-egress-deny --since '10 minutes ago'
```

Header production minimal: CSP, HSTS, `X-Content-Type-Options`, COOP, CORP, dan `Referrer-Policy`.

## 5. Menambah Layanan Eksternal

1. Tambahkan hostname ke `OUTBOUND_HTTPS_HOSTS` (guard aplikasi) dan `EGRESS_HTTPS_HOSTS` (firewall).
2. Restart container agar config Laravel diperbarui.
3. Jalankan `sudo systemctl restart pa-penajam-egress.service`.
4. Periksa log deny dan uji hanya endpoint yang diperlukan.

Jangan menambahkan wildcard domain, CIDR internet global, atau private IP ke daftar HTTPS.

## 6. Rollback Darurat Firewall

```bash
sudo systemctl disable --now pa-penajam-egress.timer
sudo nft delete table inet pa_penajam_egress
```

Rollback firewall tidak mengubah guard URL aplikasi, secret, atau security headers.