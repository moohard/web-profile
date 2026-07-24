<?php

declare(strict_types=1);

use App\Settings\SiteSettings;

beforeEach(function () {
    $this->seed();
});

it('menyediakan pengaturan hero dan statistik setelah siklus migrasi', function () {
    $migration = require database_path('settings/2026_07_24_063017_add_homepage_hero_and_stats_to_site_group.php');

    app()->forgetInstance(SiteSettings::class);

    expect(app(SiteSettings::class)->hero_enabled)->toBeTrue()
        ->and(app(SiteSettings::class)->hero_media_type)->toBeString()->toBe('image')
        ->and(app(SiteSettings::class)->hero_media_path)->toBeNull()
        ->and(app(SiteSettings::class)->hero_heading)->toBeString()->toBe('Selamat Datang di Pengadilan Agama Penajam')
        ->and(app(SiteSettings::class)->hero_subheading)->toBeNull()
        ->and(app(SiteSettings::class)->hero_cta_text)->toBeNull()
        ->and(app(SiteSettings::class)->hero_cta_link)->toBeNull()
        ->and(app(SiteSettings::class)->stats_perkara_masuk)->toBeInt()->toBe(0)
        ->and(app(SiteSettings::class)->stats_perkara_putus)->toBeInt()->toBe(0)
        ->and(app(SiteSettings::class)->stats_sidang_hari_ini)->toBeInt()->toBe(0)
        ->and(app(SiteSettings::class)->stats_kunjungan)->toBeInt()->toBe(0);

    $migration->down();
    $migration->up();
    app()->forgetInstance(SiteSettings::class);

    expect(app(SiteSettings::class)->hero_enabled)->toBeTrue()
        ->and(app(SiteSettings::class)->stats_kunjungan)->toBeInt()->toBe(0);
});
