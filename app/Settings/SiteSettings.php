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

    public static function group(): string
    {
        return 'site';
    }
}
