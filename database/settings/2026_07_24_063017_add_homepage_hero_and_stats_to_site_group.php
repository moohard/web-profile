<?php

declare(strict_types=1);

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        $this->migrator->add('site.hero_enabled', true);
        $this->migrator->add('site.hero_media_type', 'image');
        $this->migrator->add('site.hero_media_path', null);
        $this->migrator->add('site.hero_heading', 'Selamat Datang di Pengadilan Agama Penajam');
        $this->migrator->add('site.hero_subheading', null);
        $this->migrator->add('site.hero_cta_text', null);
        $this->migrator->add('site.hero_cta_link', null);
        $this->migrator->add('site.stats_perkara_masuk', 0);
        $this->migrator->add('site.stats_perkara_putus', 0);
        $this->migrator->add('site.stats_sidang_hari_ini', 0);
        $this->migrator->add('site.stats_kunjungan', 0);
    }

    public function down(): void
    {
        $this->migrator->delete('site.hero_enabled');
        $this->migrator->delete('site.hero_media_type');
        $this->migrator->delete('site.hero_media_path');
        $this->migrator->delete('site.hero_heading');
        $this->migrator->delete('site.hero_subheading');
        $this->migrator->delete('site.hero_cta_text');
        $this->migrator->delete('site.hero_cta_link');
        $this->migrator->delete('site.stats_perkara_masuk');
        $this->migrator->delete('site.stats_perkara_putus');
        $this->migrator->delete('site.stats_sidang_hari_ini');
        $this->migrator->delete('site.stats_kunjungan');
    }
};
