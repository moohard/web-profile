<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\Language;
use App\Models\SettingTranslation;
use App\Models\User;
use App\Settings\SiteSettings;
use App\Support\SettingTranslationKeys;
use Illuminate\Support\Facades\Cache;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Cache::flush();
    $this->idLang = Language::idFor('id');
    $this->enLang = Language::idFor('en');
    $this->manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
});

/**
 * Judul section beranda satu bahasa sebagai map key => baris.
 *
 * @return array<string, array{key: string, eyebrow: ?string, title: ?string, subtitle: ?string}>
 */
function homepageHeadingRows(int $languageId): array
{
    $raw = SettingTranslation::query()
        ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
        ->where('language_id', $languageId)
        ->value('value');
    $decoded = is_string($raw) ? json_decode($raw, true) : [];

    return collect(is_array($decoded) ? $decoded : [])
        ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']))
        ->keyBy(fn (array $row): string => (string) $row['key'])
        ->all();
}

/**
 * Catatan simulasi: tes ini menjalankan request section secara berurutan
 * (urutan interleaving yang akan terjadi setelah row lock terserialisasi),
 * termasuk urutan bahasa terbalik antar-request. Blocking lock yang
 * sesungguhnya antar-koneksi paralel tidak bisa dibuktikan dalam satu
 * koneksi Pest/SQLite; yang dibuktikan di sini adalah merge JSON per
 * bahasa tidak saling menimpa dan jalur lockForUpdate/insertOrIgnore
 * terlewati tanpa error.
 */
it('update judul dua section dan dua bahasa berurutan tidak saling menimpa', function () {
    SettingTranslation::query()->updateOrCreate(
        ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $this->idLang],
        ['value' => json_encode([
            ['key' => 'innovations', 'eyebrow' => 'INOVASI', 'title' => 'Inovasi Awal', 'subtitle' => null],
        ], JSON_UNESCAPED_UNICODE)],
    );
    SettingTranslation::query()->updateOrCreate(
        ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $this->enLang],
        ['value' => json_encode([
            ['key' => 'innovations', 'eyebrow' => 'INNOVATION', 'title' => 'Initial Innovation', 'subtitle' => null],
        ], JSON_UNESCAPED_UNICODE)],
    );

    // Request 1: section stats, entri bahasa dikirim terbalik (EN lalu ID).
    $this->actingAs($this->manager)
        ->patch('/admin/homepage/stats', [
            'stats_perkara_masuk' => 415,
            'stats_perkara_putus' => 390,
            'stats_sidang_hari_ini' => 14,
            'stats_kunjungan' => 9876,
            'section_heading' => [
                ['language_id' => $this->enLang, 'eyebrow' => 'STATS', 'title' => 'Case Statistics', 'subtitle' => null],
                ['language_id' => $this->idLang, 'eyebrow' => 'STATISTIK', 'title' => 'Statistik Perkara', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    // Request 2: section news pada JSON judul bahasa yang sama.
    $this->actingAs($this->manager)
        ->patch('/admin/homepage/news', [
            'section_heading' => [
                ['language_id' => $this->idLang, 'eyebrow' => 'BERITA', 'title' => 'Berita Terkini', 'subtitle' => null],
                ['language_id' => $this->enLang, 'eyebrow' => 'NEWS', 'title' => 'Latest News', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    // Request 3: ubah innovations bahasa ID saja; bahasa EN tidak disentuh.
    $this->actingAs($this->manager)
        ->patch('/admin/homepage/innovations', [
            'section_heading' => [
                ['language_id' => $this->idLang, 'eyebrow' => 'INOVASI', 'title' => 'Inovasi Terbaru', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    $idRows = homepageHeadingRows($this->idLang);
    $enRows = homepageHeadingRows($this->enLang);

    expect($idRows['innovations']['title'] ?? null)->toBe('Inovasi Terbaru')
        ->and($idRows['stats']['title'] ?? null)->toBe('Statistik Perkara')
        ->and($idRows['news']['title'] ?? null)->toBe('Berita Terkini')
        ->and($enRows['innovations']['title'] ?? null)->toBe('Initial Innovation')
        ->and($enRows['stats']['title'] ?? null)->toBe('Case Statistics')
        ->and($enRows['news']['title'] ?? null)->toBe('Latest News');

    // Request 4: section survey (SiteSettings + judul) tidak menimpa
    // nilai stats maupun judul section lain.
    $this->actingAs($this->manager)
        ->patch('/admin/homepage/survey', [
            'survey_skm' => 3.85,
            'survey_spak' => 90.5,
            'survey_spkp' => 91.25,
            'survey_respondents' => 120,
            'survey_period' => '2026',
            'survey_url' => 'https://example.test/survei',
            'section_heading' => [
                ['language_id' => $this->idLang, 'eyebrow' => 'SURVEI', 'title' => 'Survei Kepuasan', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    app()->forgetInstance(SiteSettings::class);
    $site = app(SiteSettings::class);
    $idRowsAfterSurvey = homepageHeadingRows($this->idLang);

    expect($site->stats_perkara_masuk)->toBe(415)
        ->and($site->survey_skm)->toBe(3.85)
        ->and($idRowsAfterSurvey['survey']['title'] ?? null)->toBe('Survei Kepuasan')
        ->and($idRowsAfterSurvey['stats']['title'] ?? null)->toBe('Statistik Perkara')
        ->and($idRowsAfterSurvey['news']['title'] ?? null)->toBe('Berita Terkini')
        ->and($idRowsAfterSurvey['innovations']['title'] ?? null)->toBe('Inovasi Terbaru');
});

it('penulisan pertama judul section membuat satu row per bahasa dan merge berikutnya mempertahankannya', function () {
    SettingTranslation::query()
        ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
        ->delete();

    $this->actingAs($this->manager)
        ->patch('/admin/homepage/news', [
            'section_heading' => [
                ['language_id' => $this->idLang, 'eyebrow' => null, 'title' => 'Berita Pertama', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    $this->actingAs($this->manager)
        ->patch('/admin/homepage/stats', [
            'stats_perkara_masuk' => 10,
            'stats_perkara_putus' => 9,
            'stats_sidang_hari_ini' => 1,
            'stats_kunjungan' => 100,
            'section_heading' => [
                ['language_id' => $this->idLang, 'eyebrow' => null, 'title' => 'Statistik Pertama', 'subtitle' => null],
            ],
        ])
        ->assertRedirect();

    $rows = homepageHeadingRows($this->idLang);

    expect(SettingTranslation::query()
        ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
        ->where('language_id', $this->idLang)
        ->count())->toBe(1)
        ->and($rows['news']['title'] ?? null)->toBe('Berita Pertama')
        ->and($rows['stats']['title'] ?? null)->toBe('Statistik Pertama');
});
