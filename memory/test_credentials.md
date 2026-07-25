# Test Credentials (lingkungan lokal / preview)

## Admin CMS
- URL: `/login`
- Email: `admin@papenajam.test`
- Password: `password123`
- Sumber: `ADMIN_EMAIL` / `ADMIN_PASSWORD` di `/app/.env`, di-seed oleh `AdminUserSeeder`

## Database lokal
- SQLite: `/app/database/database.sqlite` (sudah `migrate --seed`)

## Cara menjalankan
```
npm run build
php artisan serve --host 0.0.0.0 --port 3000
```
