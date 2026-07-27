# Test Credentials (lingkungan lokal / preview)

## Admin CMS
- URL: `/login`
- Email: `admin@papenajam.test`
- Password: `password`
- Sumber: `ADMIN_EMAIL` / `ADMIN_PASSWORD` di `/app/.env`, di-seed oleh `AdminUserSeeder`
- CATATAN 2FA: role Admin diwajibkan 2FA (`ADMIN_REQUIRE_2FA`, default true di produksi). Di `/app/.env` lokal nilainya `false` supaya login admin untuk testing TIDAK butuh TOTP. Bila diset true, admin tanpa 2FA akan di-redirect ke `/settings/security` (lewat confirm password) sampai 2FA dikonfirmasi.

## Role Editor & Author (khusus testing permission, dibuat manual via tinker — bukan dari seeder)
- Editor: `editor@papenajam.test` / `password`
- Author: `author@papenajam.test` / `password`

## Database lokal
- SQLite: `/app/database/database.sqlite` (sudah `migrate --seed`)

## Cara menjalankan
```
npm run build && npm run build:ssr
php artisan serve --host 0.0.0.0 --port 3000 &
node bootstrap/ssr/ssr.js &
```
