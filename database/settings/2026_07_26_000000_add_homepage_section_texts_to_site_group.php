<?php

declare(strict_types=1);

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        $this->migrator->add('site.homepage_section_texts_json', json_encode([
            [
                'key' => 'quick_access',
                'eyebrow' => 'Layanan Publik',
                'title' => 'Mulai dari layanan yang paling sering dicari',
                'subtitle' => 'Empat kanal utama untuk pencari keadilan, ditambah tautan cepat ke layanan lainnya.',
            ],
            [
                'key' => 'news',
                'eyebrow' => 'Ruang Informasi',
                'title' => 'Kabar & informasi resmi',
                'subtitle' => 'Berita, pengumuman, dan panggilan sidang Pengadilan Agama Penajam.',
            ],
            [
                'key' => 'stats',
                'eyebrow' => 'Statistik',
                'title' => 'Kinerja penanganan perkara',
                'subtitle' => 'Angka yang kami buka untuk publik sebagai bentuk akuntabilitas pelayanan.',
            ],
            [
                'key' => 'live_info',
                'eyebrow' => 'Transparansi',
                'title' => 'Pantau perkara & jadwal sidang secara terbuka',
                'subtitle' => 'Transparansi proses peradilan melalui sistem informasi resmi Mahkamah Agung RI.',
            ],
            [
                'key' => 'hours_agenda',
                'eyebrow' => 'Operasional',
                'title' => 'Jam pelayanan & agenda kegiatan',
                'subtitle' => 'Rencanakan kunjungan Anda dan ikuti kegiatan resmi pengadilan.',
            ],
            [
                'key' => 'documents',
                'eyebrow' => 'Administrasi',
                'title' => 'Unduh format berkas permohonan',
                'subtitle' => 'Siapkan berkas sebelum datang ke pengadilan. Semua format tersedia gratis.',
            ],
            [
                'key' => 'innovations',
                'eyebrow' => 'Inovasi',
                'title' => 'Inovasi & aplikasi pendukung layanan',
                'subtitle' => 'Layanan digital yang kami kembangkan untuk mempermudah pencari keadilan.',
            ],
            [
                'key' => 'integrity',
                'eyebrow' => 'Integritas',
                'title' => 'Zona Integritas menuju WBK & WBBM',
                'subtitle' => 'Dokumen, komitmen, dan area pembangunan Zona Integritas yang dapat diakses publik.',
            ],
            [
                'key' => 'awards',
                'eyebrow' => 'Prestasi',
                'title' => 'Predikat & penghargaan',
                'subtitle' => 'Capaian dan apresiasi atas komitmen pelayanan Pengadilan Agama Penajam.',
            ],
            [
                'key' => 'survey',
                'eyebrow' => 'Survei Layanan',
                'title' => 'Suara masyarakat atas layanan kami',
                'subtitle' => null,
            ],
        ], JSON_UNESCAPED_UNICODE));
    }

    public function down(): void
    {
        $this->migrator->delete('site.homepage_section_texts_json');
    }
};
