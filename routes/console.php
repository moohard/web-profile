<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('sitemap:generate')->dailyAt('00:00');

// Backup harian: bersihkan cadangan lama sesuai retensi, lalu buat cadangan baru (DB + media).
Schedule::command('backup:clean')->dailyAt('01:30');
Schedule::command('backup:run')->dailyAt('02:00');

// Retensi data pribadi: pesan kontak & penilaian > N bulan + hash pengunjung harian.
Schedule::command('retention:prune')->dailyAt('01:00');

// Catatan: `media:prune-orphans` SENGAJA tidak dijadwalkan otomatis di sini.
// Jalankan `php artisan media:prune-orphans --dry-run` untuk audit terlebih
// dahulu sebelum pembersihan manual terjadwal di lingkungan produksi.
