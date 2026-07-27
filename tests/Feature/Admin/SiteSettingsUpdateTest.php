<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\Language;
use App\Models\SettingTranslation;
use App\Models\User;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Settings\WhatsappSettings;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Cache::flush();
});

function siteSettingsAdmin(): User
{
    return User::where('email', config('admin.email'))->firstOrFail();
}

/** @return array<string, mixed> */
function validSiteSettingsPayload(array $overrides = []): array
{
    return array_replace_recursive([
        'site_name' => 'Papenajam Baru',
        'logo_path' => '/storage/logo.svg',
        'favicon_path' => '/storage/favicon.ico',
        'address' => 'Jl. Nusantara No. 1',
        'phone' => '+62 811 1234',
        'email' => 'halo@example.test',
        'social_links' => [
            'instagram' => 'https://instagram.com/papenajam',
        ],
        'maps_embed' => '<iframe src="https://maps.example.test"></iframe>',
        'contact_notification_email' => 'notifikasi@example.test',
        'default_meta_title' => 'Papenajam',
        'default_meta_description' => 'Portal resmi Papenajam.',
        'og_default_image_path' => '/storage/og.jpg',
        'default_og_type' => 'website',
        'footer_text' => [
            ['language_id' => Language::idFor('id'), 'value' => 'Footer Indonesia'],
            ['language_id' => Language::idFor('en'), 'value' => 'Footer English'],
        ],
        'whatsapp_number' => '628123456789',
        'whatsapp_enabled' => true,
        'whatsapp_default_message' => 'Halo dari Papenajam',
        'hero_enabled' => true,
        'hero_media_type' => 'image',
        'hero_media_path' => '/storage/hero.jpg',
        'hero_heading' => 'Pelayanan yang berintegritas',
        'hero_subheading' => 'Pengadilan Agama Penajam',
        'hero_cta_text' => 'Lihat layanan',
        'hero_cta_link' => '/layanan',
        'stats_perkara_masuk' => 120,
        'stats_perkara_putus' => 98,
        'stats_sidang_hari_ini' => 12,
        'stats_kunjungan' => 2500,
        'retention_contact_months' => 0,
        'retention_rating_months' => 0,
        'announcement_ticker' => 'Hindari praktik percaloan. Gunakan e-Court.',
        'service_hours' => [
            [
                'label' => 'Senin – Kamis',
                'hours' => '08.00 – 16.30',
                'note' => 'Istirahat 12.00–13.00',
            ],
            [
                'label' => 'Jumat',
                'hours' => '08.00 – 16.30',
                'note' => null,
            ],
            [
                'label' => 'Sabtu – Minggu',
                'hours' => 'Tutup',
                'note' => null,
            ],
        ],
        'service_hours_note' => 'Libur nasional tutup.',
        'survey_skm' => 3.45,
        'survey_spak' => 88.5,
        'survey_spkp' => 90.1,
        'survey_respondents' => 120,
        'survey_period' => 'Triwulan II 2026',
        'survey_url' => 'https://survei.badilag.net/contoh',
        'direktori_putusan_url' => 'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html',
    ], $overrides);
}

it('admin dapat melihat dan memperbarui pengaturan situs', function () {
    $this->actingAs(siteSettingsAdmin())
        ->get('/admin/settings')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/settings/index')
            ->has('site')
            ->has('site.hero_enabled')
            ->has('site.stats_perkara_masuk')
            ->has('site.announcement_ticker')
            ->has('site.service_hours')
            ->has('site.survey_skm')
            ->has('site.direktori_putusan_url')
            ->has('seo')
            ->has('whatsapp')
            ->has('languages', 2)
        );

    $this->actingAs(siteSettingsAdmin())
        ->put('/admin/settings', validSiteSettingsPayload())
        ->assertRedirect();

    Cache::flush();
    app()->forgetInstance(SiteSettings::class);
    app()->forgetInstance(SeoSettings::class);
    app()->forgetInstance(WhatsappSettings::class);

    expect(app(SiteSettings::class)->site_name)->toBe('Papenajam Baru')
        ->and(app(SiteSettings::class)->address)->toBe('Jl. Nusantara No. 1')
        ->and(app(SiteSettings::class)->social_links)->toBe([
            'instagram' => 'https://instagram.com/papenajam',
        ])
        ->and(app(SeoSettings::class)->default_meta_title)->toBe('Papenajam')
        ->and(app(WhatsappSettings::class)->number)->toBe('628123456789')
        ->and(app(WhatsappSettings::class)->enabled)->toBeTrue()
        ->and(app(SiteSettings::class)->hero_enabled)->toBeTrue()
        ->and(app(SiteSettings::class)->hero_media_type)->toBe('image')
        ->and(app(SiteSettings::class)->hero_media_path)->toBe('/storage/hero.jpg')
        ->and(app(SiteSettings::class)->hero_heading)->toBe('Pelayanan yang berintegritas')
        ->and(app(SiteSettings::class)->hero_subheading)->toBe('Pengadilan Agama Penajam')
        ->and(app(SiteSettings::class)->hero_cta_text)->toBe('Lihat layanan')
        ->and(app(SiteSettings::class)->hero_cta_link)->toBe('/layanan')
        ->and(app(SiteSettings::class)->stats_perkara_masuk)->toBe(120)
        ->and(app(SiteSettings::class)->stats_perkara_putus)->toBe(98)
        ->and(app(SiteSettings::class)->stats_sidang_hari_ini)->toBe(12)
        ->and(app(SiteSettings::class)->stats_kunjungan)->toBe(2500)
        ->and(app(SiteSettings::class)->announcement_ticker)->toBe('Hindari praktik percaloan. Gunakan e-Court.')
        ->and(app(SiteSettings::class)->service_hours_note)->toBe('Libur nasional tutup.')
        ->and(app(SiteSettings::class)->survey_skm)->toBe(3.45)
        ->and(app(SiteSettings::class)->survey_spak)->toBe(88.5)
        ->and(app(SiteSettings::class)->survey_spkp)->toBe(90.1)
        ->and(app(SiteSettings::class)->survey_respondents)->toBe(120)
        ->and(app(SiteSettings::class)->survey_period)->toBe('Triwulan II 2026')
        ->and(app(SiteSettings::class)->survey_url)->toBe('https://survei.badilag.net/contoh')
        ->and(app(SiteSettings::class)->direktori_putusan_url)->toContain('pa-penajam')
        ->and(json_decode(app(SiteSettings::class)->service_hours_json, true))->toHaveCount(3)
        ->and(SettingTranslation::query()
            ->where('key', 'site.footer_text')
            ->where('language_id', Language::idFor('id'))
            ->value('value'))->toBe('Footer Indonesia');
});

it('menolak URL survei non-HTTPS', function () {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            'survey_url' => 'http://insecure.example/survei',
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors('survey_url');
});

it('menolak URL layanan eksternal non-HTTPS', function (string $field) {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            $field => 'http://insecure.example/layanan',
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors($field);
})->with([
    'direktori_putusan_url',
    'ecourt_url',
]);

it('menolak tautan CTA hero non-HTTPS', function () {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            'hero_cta_text' => 'Layanan',
            'hero_cta_link' => 'http://insecure.example/layanan',
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors('hero_cta_link');
});

it('menolak tautan CTA hero dengan skema javascript', function () {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            'hero_cta_link' => 'javascript:alert(1)',
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors('hero_cta_link');
});

it('menolak tautan CTA hero protocol-relative', function () {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            'hero_cta_link' => '//evil.example/phish',
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors('hero_cta_link');
});

it('menolak path media hero yang tidak aman', function (string $heroMediaPath) {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload([
            'hero_media_path' => $heroMediaPath,
        ]))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors('hero_media_path');
})->with([
    'path traversal' => '../hero.jpg',
    'data URL' => 'data:image/svg+xml;base64,PHN2Zz4=',
    'javascript URL' => 'javascript:alert(1)',
]);

it('menolak CTA hero yang tidak berpasangan', function (array $overrides, string $field) {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload($overrides))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors($field);
})->with([
    'teks tanpa tautan' => [
        ['hero_cta_text' => 'Lihat layanan', 'hero_cta_link' => null],
        'hero_cta_link',
    ],
    'tautan tanpa teks' => [
        ['hero_cta_text' => null, 'hero_cta_link' => '/layanan'],
        'hero_cta_text',
    ],
]);

it('menolak statistik beranda yang bukan bilangan bulat tidak negatif', function (array $overrides, string $field) {
    $this->actingAs(siteSettingsAdmin())
        ->from('/admin/settings')
        ->put('/admin/settings', validSiteSettingsPayload($overrides))
        ->assertRedirect('/admin/settings')
        ->assertSessionHasErrors($field);
})->with([
    'angka negatif' => [
        ['stats_perkara_masuk' => -1],
        'stats_perkara_masuk',
    ],
    'string' => [
        ['stats_kunjungan' => 'banyak'],
        'stats_kunjungan',
    ],
]);

it('non-admin tanpa admin.access-system tidak dapat mengakses pengaturan situs', function () {
    $editor = User::factory()->create()->givePermissionTo('access-admin');

    $this->actingAs($editor)->get('/admin/settings')->assertForbidden();
    $this->actingAs($editor)->put('/admin/settings', [])->assertForbidden();
});

it('Author tidak dapat mengakses pengaturan situs', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $this->actingAs($author)->get('/admin/settings')->assertForbidden();
    $this->actingAs($author)->put('/admin/settings', [])->assertForbidden();
});
