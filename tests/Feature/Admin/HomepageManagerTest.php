<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\Language;
use App\Models\SettingTranslation;
use App\Models\User;
use App\Settings\SiteSettings;
use App\Support\SettingTranslationKeys;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Cache::flush();
    $this->idLang = Language::idFor('id');
    $this->enLang = Language::idFor('en');
});

it('mengizinkan Admin dan Pengelola Website membuka Kelola Beranda satu pintu, serta menolak Editor dan Author', function () {
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $expectedOrder = [
        'hero',
        'quick_access',
        'innovations',
        'ticker_marquee',
        'news',
        'stats',
        'live_info',
        'hours_agenda',
        'cta_putusan',
        'documents',
        'integrity',
        'awards',
        'survey',
    ];

    foreach ([$admin, $manager] as $allowedUser) {
        $this->actingAs($allowedUser)
            ->get('/admin/homepage')
            ->assertSuccessful()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/homepage/index')
                ->has('sections', count($expectedOrder))
                ->where('sections', function ($sections) use ($expectedOrder): bool {
                    return collect($sections)->pluck('key')->all() === $expectedOrder;
                })
                ->has('site')
                ->has('translations')
                ->has('languages', 2)
            );
    }

    $this->actingAs($editor)->get('/admin/homepage')->assertForbidden();
    $this->actingAs($author)->get('/admin/homepage')->assertForbidden();
});

it('menyimpan bagian beranda secara parsial tanpa menimpa bagian lain atau bahasa lain serta menyegarkan cache publik', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    // Siapkan data awal untuk membuktikan bagian lain dan bahasa lain TIDAK tertimpa
    $site = app(SiteSettings::class);
    $site->site_name = 'Pengadilan Agama Penajam';
    $site->hero_enabled = true;
    $site->survey_skm = 3.85;
    $site->save();

    SettingTranslation::query()->updateOrCreate(
        ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $this->idLang],
        ['value' => json_encode([
            ['key' => 'innovations', 'eyebrow' => 'INOVASI', 'title' => 'Inovasi Tetap Utuh', 'subtitle' => 'Subjudul inovasi'],
            ['key' => 'stats', 'eyebrow' => 'DATA', 'title' => 'Judul Statistik Lama', 'subtitle' => 'Sub lama'],
        ], JSON_UNESCAPED_UNICODE)],
    );
    SettingTranslation::query()->updateOrCreate(
        ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $this->enLang],
        ['value' => json_encode([
            ['key' => 'stats', 'eyebrow' => 'STATS', 'title' => 'English Stats Unchanged', 'subtitle' => 'EN sub'],
        ], JSON_UNESCAPED_UNICODE)],
    );

    // Panaskan cache publik terlebih dahulu
    $this->get('/')->assertSuccessful();

    // Update parsial HANYA bagian stats dan hanya mengirim judul bahasa Indonesia
    $this->actingAs($manager)
        ->patch('/admin/homepage/stats', [
            'stats_perkara_masuk' => 415,
            'stats_perkara_putus' => 390,
            'stats_sidang_hari_ini' => 14,
            'stats_kunjungan' => 9876,
            'section_heading' => [
                [
                    'language_id' => $this->idLang,
                    'eyebrow' => 'KINERJA PERKARA',
                    'title' => 'Statistik Perkara Terbaru 2026',
                    'subtitle' => 'Rekapitulasi penanganan perkara',
                ],
            ],
        ])
        ->assertRedirect();

    app()->forgetInstance(SiteSettings::class);
    $freshSite = app(SiteSettings::class);

    expect($freshSite->stats_perkara_masuk)->toBe(415)
        ->and($freshSite->stats_perkara_putus)->toBe(390)
        // Pengaturan bagian lain wajib tetap utuh
        ->and($freshSite->site_name)->toBe('Pengadilan Agama Penajam')
        ->and($freshSite->hero_enabled)->toBeTrue()
        ->and($freshSite->survey_skm)->toBe(3.85);

    // Teks section `innovations` di bahasa ID dan `stats` di bahasa EN wajib tetap utuh
    $idRaw = SettingTranslation::query()
        ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
        ->where('language_id', $this->idLang)
        ->value('value');
    $enRaw = SettingTranslation::query()
        ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
        ->where('language_id', $this->enLang)
        ->value('value');

    $idSections = collect(json_decode((string) $idRaw, true))->keyBy('key');
    $enSections = collect(json_decode((string) $enRaw, true))->keyBy('key');

    expect($idSections->get('stats')['title'])->toBe('Statistik Perkara Terbaru 2026')
        ->and($idSections->get('innovations')['title'])->toBe('Inovasi Tetap Utuh')
        ->and($enSections->get('stats')['title'])->toBe('English Stats Unchanged');

    // Cache publik sudah ter-flush: halaman depan menampilkan nilai baru
    $this->get('/')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.perkaraMasuk', 415)
            ->where('sectionTexts.stats.title', 'Statistik Perkara Terbaru 2026')
            ->where('sectionTexts.innovations.title', 'Inovasi Tetap Utuh')
        );
});

it('memvalidasi per bagian pada Kelola Beranda termasuk keamanan URL hero dan survei HTTPS', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    $this->actingAs($manager)
        ->from('/admin/homepage')
        ->patch('/admin/homepage/hero', [
            'hero_enabled' => true,
            'hero_media_type' => 'image',
            'hero_media_path' => '../rahasia.jpg',
            'hero_cta_link' => 'javascript:alert(1)',
            'hero_heading' => [['language_id' => $this->idLang, 'value' => 'Judul']],
            'hero_subheading' => [['language_id' => $this->idLang, 'value' => 'Sub']],
            'hero_cta_text' => [['language_id' => $this->idLang, 'value' => 'Buka']],
        ])
        ->assertRedirect('/admin/homepage')
        ->assertSessionHasErrors(['hero_media_path', 'hero_cta_link']);

    $this->actingAs($manager)
        ->from('/admin/homepage')
        ->patch('/admin/homepage/survey', [
            'survey_skm' => 3.9,
            'survey_spak' => 92.5,
            'survey_spkp' => 94.0,
            'survey_respondents' => 150,
            'survey_period' => 'Semester II 2026',
            'survey_url' => 'http://tidak-aman.example/survei',
        ])
        ->assertRedirect('/admin/homepage')
        ->assertSessionHasErrors('survey_url');
});
