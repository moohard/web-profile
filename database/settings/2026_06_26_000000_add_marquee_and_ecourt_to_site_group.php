<?php

declare(strict_types=1);

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        $this->migrator->add('site.ecourt_url', 'https://ecourt.mahkamahagung.go.id');
        $this->migrator->add('site.marquee_items_json', json_encode([
            'Pendaftaran Perkara Online (E-Court)',
            'Pos Bantuan Hukum (Posbakum)',
            'Aplikasi SIPP & Info Perkara',
            'Gugatan Mandiri & Anjungan Mandiri',
            'Pengaduan Masyarakat (SIWAS)',
            'Prodeo - Bantuan Hukum Gratis',
            'Aplikasi Sidang Keliling',
            'Validasi Akta Cerai Online',
            'Antrean Sidang Online',
            'Pengambilan Produk Pengadilan',
        ], JSON_UNESCAPED_UNICODE));
    }

    public function down(): void
    {
        $this->migrator->delete('site.ecourt_url');
        $this->migrator->delete('site.marquee_items_json');
    }
};
