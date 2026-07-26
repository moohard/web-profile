<?php

declare(strict_types=1);

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class SiteSettings extends Settings
{
    public ?string $address;

    public string $phone = '';

    public ?string $email;

    /** @var array<string, string> */
    public array $social_links = [];

    public ?string $maps_embed;

    public ?string $contact_notification_email;

    public ?string $logo_path;

    public ?string $favicon_path;

    public string $site_name;

    public bool $hero_enabled = true;

    public string $hero_media_type = 'image';

    public ?string $hero_media_path = null;

    public ?string $hero_heading = 'Selamat Datang di Pengadilan Agama Penajam';

    public ?string $hero_subheading = null;

    public ?string $hero_cta_text = null;

    public ?string $hero_cta_link = null;

    public int $stats_perkara_masuk = 0;

    public int $stats_perkara_putus = 0;

    public int $stats_sidang_hari_ini = 0;

    public int $stats_kunjungan = 0;

    public ?string $announcement_ticker = null;

    /** JSON string: list of {label, hours, note?} */
    public string $service_hours_json = '[]';

    public ?string $service_hours_note = null;

    public float $survey_skm = 0;

    public float $survey_spak = 0;

    public float $survey_spkp = 0;

    public int $survey_respondents = 0;

    public ?string $survey_period = null;

    public ?string $survey_url = null;

    public ?string $direktori_putusan_url = null;

    public ?string $ecourt_url = null;

    /** JSON string: list of label pita layanan berjalan */
    public string $marquee_items_json = '[]';

    /** JSON string: list of {key, eyebrow, title, subtitle} judul section beranda */
    public string $homepage_section_texts_json = '[]';

    /** Retensi data pribadi dalam bulan; 0 = simpan selamanya. */
    public int $retention_contact_months = 0;

    public int $retention_rating_months = 0;

    public static function group(): string
    {
        return 'site';
    }
}
