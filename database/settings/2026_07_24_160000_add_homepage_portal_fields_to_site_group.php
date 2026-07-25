<?php

declare(strict_types=1);

use Spatie\LaravelSettings\Migrations\SettingsMigration;

return new class extends SettingsMigration
{
    public function up(): void
    {
        $this->migrator->add(
            'site.announcement_ticker',
            'Selamat datang di Website Resmi Pengadilan Agama Penajam. Hindari praktik percaloan — urus perkara secara mandiri atau melalui e-Court. Mari wujudkan WBK dan WBBM bersama.',
        );
        $this->migrator->add('site.service_hours_json', json_encode([
            [
                'label' => 'Senin – Kamis',
                'hours' => '08.00 – 16.30',
                'note' => 'Istirahat 12.00–13.00',
            ],
            [
                'label' => 'Jumat',
                'hours' => '08.00 – 16.30',
                'note' => 'Istirahat 11.30–13.00',
            ],
            [
                'label' => 'Sabtu – Minggu',
                'hours' => 'Tutup',
            ],
            [
                'label' => 'Libur Nasional',
                'hours' => 'Tutup',
            ],
        ], JSON_UNESCAPED_UNICODE));
        $this->migrator->add(
            'site.service_hours_note',
            'Jadwal dapat menyesuaikan ketentuan cuti bersama dan libur nasional.',
        );
        $this->migrator->add('site.survey_skm', 0.0);
        $this->migrator->add('site.survey_spak', 0.0);
        $this->migrator->add('site.survey_spkp', 0.0);
        $this->migrator->add('site.survey_respondents', 0);
        $this->migrator->add('site.survey_period', null);
        $this->migrator->add('site.survey_url', null);
        $this->migrator->add(
            'site.direktori_putusan_url',
            'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html',
        );
    }

    public function down(): void
    {
        $this->migrator->delete('site.announcement_ticker');
        $this->migrator->delete('site.service_hours_json');
        $this->migrator->delete('site.service_hours_note');
        $this->migrator->delete('site.survey_skm');
        $this->migrator->delete('site.survey_spak');
        $this->migrator->delete('site.survey_spkp');
        $this->migrator->delete('site.survey_respondents');
        $this->migrator->delete('site.survey_period');
        $this->migrator->delete('site.survey_url');
        $this->migrator->delete('site.direktori_putusan_url');
    }
};
