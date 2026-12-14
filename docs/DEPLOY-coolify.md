# Deploy ke Coolify — papenajam-web

Dokumentasi step-by-step untuk men-deploy **papenajam-web** (Laravel 13 + Inertia v3 SSR + React 19 + PostgreSQL) ke instance Coolify yang berjalan di `http://localhost:8000`.

> Stack: PHP 8.4, Inertia v3 (SSR), React 19, Tailwind v4, PostgreSQL, spatie/laravel-medialibrary, spatie/laravel-permission.

---

## 0. Prasyarat

- Coolify sudah berjalan dan bisa diakses di `http://localhost:8000`.
- Server target (Coolify sendiri atau server lain via SSH) sudah terhubung di **Project → Servers**.
- Source code sudah di-push ke Git remote (GitHub/GitLab/Gitea/Bitbucket) dan Coolify punya akses ke repo.
- Akun admin siap dibuat — catat email & password aman untuk env `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## 1. Tambahkan PostgreSQL Service (Coolify Managed)

1. Buka Coolify → project tujuan → **+ New Resource**.
2. Pilih **Databases → PostgreSQL**.
3. Beri nama (mis. `papenajam-db`), set database name `papenajam`, username, password.
4. Klik **Deploy**. Tunggu sampai status `running`.
5. Catat hostname service (format: `<service-name>.<network>` atau nama container Coolify seperti `papenajam-db`).

---

## 2. Buat Aplikasi dari Git

1. Di project yang sama, **+ New Resource → Application → Public/Private repository** (atau Git juga bisa).
2. Pilih repository **papenajam-web** dan branch `main`.
3. **Configuration:**
   - **Build Pack:** Nixpacks  ← sesuai pilihan kita
   - **Base/Builder Image:** biarkan default
   - **Port:** `8000`  ← Coolify akan inject `PORT=8000` ke container
   - **Health Check Path:** `/up`  ← Laravel sudah expose ini (lihat `bootstrap/app.php`)
4. **Domains:** isi domain yang diinginkan, mis. `http://papenajam.localhost` atau IP:port. Bisa juga pakai domain yang Coolify sediakan otomatis (`<random>.coolify-domain`).

> Catatan: file `nixpacks.toml` yang sudah di-commit akan otomatis dibaca Coolify. Anda tidak perlu set apapun lagi untuk build phase.

---

## 3. Set Environment Variables

Buka tab **Environment Variables** pada aplikasi, lalu isi sesuai `.env.coolify.example` (referensi lengkap di repo).

**Minimal yang WAJIB diisi sebelum deploy pertama:**

| Key | Contoh | Catatan |
|-----|--------|---------|
| `APP_NAME` | `Papenajam` | |
| `APP_ENV` | `production` | |
| `APP_KEY` | *(kosongkan, lihat §4)* | base64, generate sekali |
| `APP_DEBUG` | `false` | JANGAN `true` di prod |
| `APP_URL` | `http://papenajam.localhost` | Domain yang Anda daftar di Coolify |
| `ASSET_URL` | sama dengan `APP_URL` | Untuk URL aset Vite |
| `LOG_CHANNEL` | `stderr` | Supaya log masuk ke UI Coolify |
| `DB_CONNECTION` | `pgsql` | |
| `DB_HOST` | `papenajam-db` | Hostname service PostgreSQL (lihat §1) |
| `DB_PORT` | `5432` | |
| `DB_DATABASE` | `papenajam` | |
| `DB_USERNAME` | *(SECRET)* | |
| `DB_PASSWORD` | *(SECRET)* | Tandai sebagai Secret |
| `CACHE_STORE` | `database` | Bisa `redis` nanti |
| `SESSION_DRIVER` | `database` | |
| `QUEUE_CONNECTION` | `database` | |
| `FILESYSTEM_DISK` | `public` | |
| `ADMIN_EMAIL` | `admin@papenajam.test` | Untuk seeder awal |
| `ADMIN_PASSWORD` | *(SECRET)* | GANTI setelah login pertama |
| `VITE_APP_NAME` | `${APP_NAME}` | |

Yang otomatis di-set Coolify (jangan di-override): `PORT`, `HOST`, `COOLIFY_*`.

---

## 4. Generate APP_KEY

Karena `APP_KEY` tidak boleh kosong di production, ada 2 opsi:

**Opsi A — Generate via Coolify Terminal (recommended):**
1. Deploy pertama kali biarkan gagal di health check (OK, lanjut).
2. Buka aplikasi → tab **Terminal** → jalankan:
   ```bash
   php artisan key:generate --show
   ```
3. Copy base64 key yang muncul, paste ke env `APP_KEY` (tipe: Secret).
4. Redeploy.

**Opsi B — Generate lokal lalu copy:**
```bash
php artisan key:generate --show
```
Copy hasilnya ke env `APP_KEY`.

---

## 5. Hubungkan Database ke Aplikasi

1. Di halaman aplikasi → **Network** (atau tab database).
2. Tambahkan service PostgreSQL (dari §1) ke network aplikasi ini.
3. Pastikan `DB_HOST` cocok dengan nama service (lihat info koneksi di halaman DB service — Coolify biasanya punya tombol "Attach to application" yang otomatis set env).

---

## 6. Tambahkan Persistent Volume (PENTING)

Karena aplikasi menyimpan media upload ke `storage/app/public` dan log ke `storage/logs`, **data akan hilang** tiap redeploy kalau tidak di-mount.

1. Buka aplikasi → tab **Storages** → **+ Add Storage**.
2. Isi:
   - **Name:** `storage-app`
   - **Mount Path:** `/app/storage/app`
   - **Host Path:** *(biarkan kosong untuk Coolify-managed volume)*
3. Tambah storage kedua untuk persist database file (optional kalau PG pakai volume sendiri).
4. Tambahan opsional tapi disarankan: `/app/storage/logs`.

> Tanpa volume ini, setiap redeploy akan menghapus semua upload user dan media.

---

## 7. Deploy!

1. Klik **Deploy** → **Deploy (Build)**.
2. Tunggu sampai status `Building → Running`. Bisa pantau log realtime.
3. Setelah status `running`, cek health check ke `/up` → harus return `200 OK`.

### Verifikasi cepat

```bash
# Dari mesin host Coolify
curl http://<app-domain>/up
# Expected: 200 OK, body "OK" atau JSON status
```

Buka domain aplikasi di browser → harus muncul halaman portal publik.

### Urutan wajib saat update: backup, migrasi, sinkronisasi role/permission, baru trafik live

Rilis yang menambah tabel/kolom baru (mis. `lock_version` untuk optimistic locking artikel/halaman, atau `media_library_items` dan role **Pengelola Website** / `Website Manager`) **wajib** mengikuti runbook terverifikasi berikut pada instalasi existing:

1. **Backup database & media terlebih dahulu** sebelum deploy:
   ```bash
   php artisan backup:run
   ```
2. **Jalankan migrasi database** sebelum kode baru melayani trafik. Di Coolify urutan ini otomatis karena `start.sh` menjalankan `php artisan migrate --force --isolated` saat container boot. Untuk deploy manual di luar alur ini, jalankan:
   ```bash
   php artisan migrate --force
   ```
3. **Sinkronkan role & permission (`RolePermissionSeeder`)** pada deployment existing. `start.sh` hanya menjalankan seeder awal ketika tabel `users` masih kosong, sehingga instalasi yang sudah memiliki akun **wajib** menjalankan seeder idempoten ini setiap kali ada penambahan role atau permission baru (aman dijalankan berulang, tidak mengubah akun maupun penugasan role existing):
   ```bash
   php artisan db:seed --class=RolePermissionSeeder --force
   php artisan permission:cache-reset
   ```
4. **Verifikasi role `Website Manager` dan permission** sudah terdaftar:
   ```bash
   php artisan tinker --execute 'dump(\Spatie\Permission\Models\Role::withCount("permissions")->pluck("permissions_count", "name")->all());'
   ```
   Pastikan `Admin`, `Website Manager`, `Editor`, dan `Author` semuanya muncul dengan jumlah permission > 0.
5. **Audit media sementara (opsional, dry-run saja):** `media:prune-orphans` tidak dijadwalkan otomatis di `routes/console.php`. Gunakan `--dry-run` terlebih dahulu untuk memeriksa kandidat upload sementara yatim tanpa menghapus berkas:
   ```bash
   php artisan media:prune-orphans --days=7 --dry-run
   ```

Tab editor yang dibuka sebelum deploy masih memakai form lama tanpa token `lock_version`, sehingga simpanan pertamanya setelah deploy **ditolak dan data server tidak berubah**. **Sebelum deploy, minta setiap editor menyimpan pekerjaannya dan menutup semua tab editor (artikel dan halaman)** — itu satu-satunya cara menjamin tidak ada ketikan yang hilang.

Bila ada tab yang tertinggal, yang terlihat editornya bergantung pada `ASSET_URL`:

- **`ASSET_URL` diisi** (nilai pada tabel §3): versi aset Inertia dihitung dari `ASSET_URL`, jadi tidak berubah saat deploy dan tab lama **tidak dimuat ulang**. Editor melihat toast error *"…Salin dulu pekerjaan yang belum tersimpan…"* dan isi form lama tetap utuh sampai halaman dimuat ulang secara manual.
- **`ASSET_URL` kosong**: versi aset mengikuti hash manifest, jadi simpanan pertama memicu reload paksa (409) dan tab lama tidak sempat menampilkan apa pun. Setelah reload, editor baru menampilkan pesan penolakan yang sama dan — bila ada — menawarkan draft autosave terakhir. Snapshot autosave ditulis tiap 30 detik atau saat tab disembunyikan, sehingga **ketikan setelah snapshot terakhir hilang**.

Setelah memuat ulang, draft buatan form lama dipulihkan lewat *Pulihkan*. Draft itu tidak membawa token, jadi penyimpanan tetap ditolak sampai editor memilih *Pertahankan draft saya (timpa versi server)*.

---

## 8. Setup Pasca-Deploy

### 8.1. Login Admin Pertama

- Buka `http://<app-domain>/login` (atau route admin yang sesuai).
- Login dengan `ADMIN_EMAIL` dan `ADMIN_PASSWORD` dari env.
- **SEGERA ganti password** via halaman profile/settings.

### 8.2. Seed Konten Awal (Opsional)

Buka Coolify → Terminal aplikasi → jalankan seeder yang relevan:
```bash
php artisan db:seed --class=HomepageContentSeeder
php artisan db:seed --class=ContactPageSeeder
php artisan db:seed --class=ContentTypeSeeder
php artisan db:seed --class=LanguageSeeder
# Lihat database/seeders/ untuk daftar lengkap
```

### 8.3. Generate Sitemap Pertama

```bash
php artisan sitemap:generate
```

### 8.4. Test Upload Media

Upload satu file via panel admin → pastikan muncul di `storage/app/public/` dan URL-nya accessible di browser.

---

## 9. Troubleshooting

### Container terus restart / health check gagal
- Cek **Logs** aplikasi → cari baris `[start.sh]`.
- Paling sering: `APP_KEY` kosong, atau `DB_HOST` salah, atau database belum running.
- Health check path `/up` harus return 200. Kalau 500, kemungkinan exception di bootstrap (cek `storage/logs/laravel.log` via Terminal).

### Halaman blank / 500 di route tertentu
- SSR kemungkinan belum jalan. Cek log: `[start.sh] Memulai Inertia SSR server`.
- Cek apakah `bootstrap/ssr/ssr.mjs` ada: `ls -la bootstrap/ssr/` di Terminal.
- Kalau tidak ada, jalankan manual: `npm run build:ssr` lalu restart container.

### Upload media gagal / gambar tidak muncul
- Pastikan persistent volume `/app/storage/app` sudah ter-mount (§6).
- Cek symlink: `ls -la public/storage` → harus menunjuk ke `../storage/app/public`.
- Re-create kalau perlu: `php artisan storage:link`.

### Migrasi database gagal
- Cek koneksi DB: di Terminal jalankan `php artisan db:show` atau `php artisan tinker` lalu `DB::connection()->getPdo()`.
- Pastikan service PostgreSQL dan aplikasi berada di network yang sama (§5).

### Permission denied di storage
- SSH/Terminal: `chmod -R u+rwX storage bootstrap/cache`.

### Log tidak muncul di Coolify
- Set `LOG_CHANNEL=stderr` (bukan `stack`).
- Atau pantau via Terminal: `tail -f storage/logs/laravel.log`.

---

## 10. Produksi Lanjutan (Opsional)

Setup saat ini cocok untuk **MVP / staging**. Untuk produksi high-traffic, pertimbangkan:

### 10.1. Ganti `php artisan serve` dengan FrankenPHP/Octane
`php artisan serve` adalah development server. Ganti dengan:
- **FrankenPHP** (recommended Laravel) — via Dockerfile atau pakai `laravel/frankenphp`.
- **Laravel Octane** dengan FrankenPHP/Redis — untuk throughput tinggi.

Untuk ini disarankan pindah dari Nixpacks ke Dockerfile custom (lihat §11).

### 10.2. Cache & Queue pakai Redis
1. Tambah service Redis Coolify.
2. Set env:
   ```
   CACHE_STORE=redis
   SESSION_DRIVER=redis
   QUEUE_CONNECTION=redis
   REDIS_HOST=<redis-service>
   REDIS_PASSWORD=<secret>
   ```
3. Redeploy.

### 10.3. Filesystem pakai S3/Spaces
Isi `AWS_*` di env, lalu set `FILESYSTEM_DISK=s3` dan `MEDIA_DISK=s3`.

### 10.4. SSL/TLS
Coolify otomatis dapat Let's Encrypt kalau domain Anda public & resolve ke server. Untuk localhost, pakai self-signed atau akses via HTTP saja.

---

## 11. Migrasi ke Dockerfile Custom (kalau perlu)

Kalau ada kebutuhan yang tidak tercover Nixpacks:
1. Buat `Dockerfile` di root project (basis `php:8.4-fpm-alpine` + Node + supervisord).
2. Di Coolify, ubah **Build Pack** dari Nixpacks → **Dockerfile**.
3. Akan butuh setup `nginx`/`frankenphp` dan supervisord sendiri.

---

## File yang ditambahkan untuk deployment

| File | Fungsi |
|------|--------|
| `nixpacks.toml` | Konfigurasi build Coolify/Nixpacks (PHP 8.4, ext, SSR build) |
| `start.sh` | Entrypoint multi-proses (SSR + web + worker + scheduler) |
| `.coolifyignore` | Daftar path yang di-skip saat build context |
| `.env.coolify.example` | Template daftar env vars untuk Coolify |
| `docs/DEPLOY-coolify.md` | Dokumentasi ini |

---

## Quick Checklist

- [ ] Repo sudah di-push ke Git remote
- [ ] PostgreSQL service dibuat & running di Coolify
- [ ] Aplikasi dibuat dari Git, build pack Nixpacks, port 8000
- [ ] Domain sudah diset di Coolify
- [ ] Env vars sesuai §3 sudah diisi (terutama DB & APP_URL)
- [ ] `APP_KEY` sudah di-generate dan di-set (§4)
- [ ] PostgreSQL service ter-attach ke network aplikasi (§5)
- [ ] Persistent volume `/app/storage/app` ditambahkan (§6)
- [ ] Deploy berhasil, `/up` return 200 (§7)
- [ ] Login admin pertama & ganti password (§8.1)
- [ ] Test upload media (§8.4)
