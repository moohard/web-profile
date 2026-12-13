<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageSectionRequest;
use App\Models\Award;
use App\Models\Banner;
use App\Models\HomepageLink;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Models\SettingTranslation;
use App\Settings\SiteSettings;
use App\Support\PublicLayoutProps;
use App\Support\SettingTranslationKeys;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class HomepageManagerController extends Controller
{
    /**
     * Halaman satu pintu untuk mengelola seluruh bagian beranda sesuai urutan website publik.
     */
    public function index(): Response
    {
        $site = app(SiteSettings::class);
        $languages = Language::active()->get(['id', 'code', 'name']);
        $currentLangId = Language::current()->id;

        $translations = SettingTranslation::query()
            ->whereIn('key', SettingTranslationKeys::HOMEPAGE_KEYS)
            ->whereIn('language_id', $languages->pluck('id'))
            ->get()
            ->groupBy('key');

        $activeBannersCount = Banner::query()->where('is_active', true)->count();
        $quickAccessCount = HomepageLink::query()->where('group', 'quick_access')->where('is_active', true)->count();
        $liveInfoCount = HomepageLink::query()->where('group', 'live_info')->where('is_active', true)->count();
        $documentsCount = HomepageLink::query()->where('group', 'document')->where('is_active', true)->count();
        $innovationsCount = Innovation::query()->count();
        $integrityCount = IntegrityZone::query()->count();
        $awardsCount = Award::query()->count();
        $publishedPostsCount = PostTranslation::query()
            ->where('language_id', $currentLangId)
            ->whereHas('post')
            ->published()
            ->count();

        $sections = [
            [
                'key' => 'hero',
                'order' => 1,
                'title' => 'Hero Utama & Slide Banner',
                'summary' => "{$activeBannersCount} slide banner aktif · Hero global ".($site->hero_enabled ? 'aktif' : 'nonaktif'),
                'manageUrl' => route('admin.banners.index'),
                'manageLabel' => 'Kelola Slide Banner',
            ],
            [
                'key' => 'quick_access',
                'order' => 2,
                'title' => 'Layanan Prioritas (Akses Cepat)',
                'summary' => "{$quickAccessCount} kartu layanan cepat aktif di bawah hero",
                'manageUrl' => route('admin.homepage-links.index'),
                'manageLabel' => 'Kelola Tautan Layanan',
            ],
            [
                'key' => 'innovations',
                'order' => 3,
                'title' => 'Inovasi Layanan',
                'summary' => "{$innovationsCount} program inovasi ditampilkan",
                'manageUrl' => route('admin.innovations.index'),
                'manageLabel' => 'Kelola Daftar Inovasi',
            ],
            [
                'key' => 'ticker_marquee',
                'order' => 4,
                'title' => 'Pita Pengumuman Atas & Ragam Layanan',
                'summary' => 'Teks informasi berjalan di bagian atas dan pita transisi layanan',
                'manageUrl' => null,
                'manageLabel' => null,
            ],
            [
                'key' => 'news',
                'order' => 5,
                'title' => 'Berita, Pengumuman, & Panggilan Sidang',
                'summary' => "{$publishedPostsCount} publikasi telah terbit",
                'manageUrl' => route('admin.posts.index', ['type' => 'berita']),
                'manageLabel' => 'Kelola Berita & Pengumuman',
            ],
            [
                'key' => 'stats',
                'order' => 6,
                'title' => 'Statistik Perkara & Kinerja',
                'summary' => "Perkara masuk {$site->stats_perkara_masuk} · Putus {$site->stats_perkara_putus} · Sidang hari ini {$site->stats_sidang_hari_ini}",
                'manageUrl' => null,
                'manageLabel' => null,
            ],
            [
                'key' => 'live_info',
                'order' => 7,
                'title' => 'Transparansi Perkara & Jadwal Sidang',
                'summary' => "{$liveInfoCount} kartu informasi langsung aktif",
                'manageUrl' => route('admin.homepage-links.index'),
                'manageLabel' => 'Kelola Kartu Informasi',
            ],
            [
                'key' => 'hours_agenda',
                'order' => 8,
                'title' => 'Jam Pelayanan & Agenda Kegiatan',
                'summary' => 'Jadwal operasional loket pelayanan dan agenda pengadilan',
                'manageUrl' => route('admin.posts.index', ['type' => 'agenda']),
                'manageLabel' => 'Kelola Agenda',
            ],
            [
                'key' => 'cta_putusan',
                'order' => 9,
                'title' => 'Banner Direktori Putusan',
                'summary' => $site->direktori_putusan_url ?? 'Menggunakan URL default Direktori Putusan MA',
                'manageUrl' => null,
                'manageLabel' => null,
            ],
            [
                'key' => 'documents',
                'order' => 10,
                'title' => 'Unduhan Format Dokumen',
                'summary' => "{$documentsCount} berkas formulir/dokumen aktif",
                'manageUrl' => route('admin.homepage-links.index'),
                'manageLabel' => 'Kelola Dokumen Unduhan',
            ],
            [
                'key' => 'integrity',
                'order' => 11,
                'title' => 'Zona Integritas',
                'summary' => "{$integrityCount} komponen Zona Integritas ditampilkan",
                'manageUrl' => route('admin.integrity-zones.index'),
                'manageLabel' => 'Kelola Zona Integritas',
            ],
            [
                'key' => 'awards',
                'order' => 12,
                'title' => 'Penghargaan & Capaian',
                'summary' => "{$awardsCount} penghargaan instansi ditampilkan",
                'manageUrl' => route('admin.awards.index'),
                'manageLabel' => 'Kelola Penghargaan',
            ],
            [
                'key' => 'survey',
                'order' => 13,
                'title' => 'Survei Kepuasan Layanan (SKM, SPAK, SPKP)',
                'summary' => "SKM {$site->survey_skm} · SPAK {$site->survey_spak}% · SPKP {$site->survey_spkp}% ({$site->survey_respondents} responden)",
                'manageUrl' => null,
                'manageLabel' => null,
            ],
        ];

        return Inertia::render('admin/homepage/index', [
            'sections' => $sections,
            'site' => [
                'hero_enabled' => $site->hero_enabled,
                'hero_media_type' => $site->hero_media_type,
                'hero_media_path' => $site->hero_media_path,
                'hero_cta_link' => $site->hero_cta_link,
                'stats_perkara_masuk' => $site->stats_perkara_masuk,
                'stats_perkara_putus' => $site->stats_perkara_putus,
                'stats_sidang_hari_ini' => $site->stats_sidang_hari_ini,
                'stats_kunjungan' => $site->stats_kunjungan,
                'survey_skm' => $site->survey_skm,
                'survey_spak' => $site->survey_spak,
                'survey_spkp' => $site->survey_spkp,
                'survey_respondents' => $site->survey_respondents,
                'survey_period' => $site->survey_period,
                'survey_url' => $site->survey_url,
                'direktori_putusan_url' => $site->direktori_putusan_url,
            ],
            'translations' => [
                'hero_heading' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_HEADING),
                'hero_subheading' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_SUBHEADING),
                'hero_cta_text' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_CTA_TEXT),
                'announcement_ticker' => self::mapScalar($languages, $translations, SettingTranslationKeys::ANNOUNCEMENT_TICKER),
                'marquee_items' => self::mapJsonList($languages, $translations, SettingTranslationKeys::MARQUEE_ITEMS),
                'service_hours' => self::mapServiceHours($languages, $translations),
                'service_hours_note' => self::mapScalar($languages, $translations, SettingTranslationKeys::SERVICE_HOURS_NOTE),
                'homepage_section_texts' => self::mapSectionTextsByKey($languages, $translations),
                'direktori_putusan_title' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE),
                'direktori_putusan_description' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION),
                'direktori_putusan_cta' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA),
            ],
            'languages' => $languages,
        ]);
    }

    /**
     * Simpan perubahan satu bagian beranda secara parsial tanpa menyentuh bagian atau bahasa lain.
     */
    public function updateSection(HomepageSectionRequest $request, string $section): RedirectResponse
    {
        abort_unless(in_array($section, HomepageSectionRequest::SUPPORTED_SECTIONS, true), 404);

        $data = $request->validated();
        $site = app(SiteSettings::class);

        switch ($section) {
            case 'hero':
                $site->hero_enabled = (bool) $data['hero_enabled'];
                $site->hero_media_type = $data['hero_media_type'] ?? 'image';
                $site->hero_media_path = ($data['hero_media_path'] ?? '') !== '' ? $data['hero_media_path'] : null;
                $site->hero_cta_link = ($data['hero_cta_link'] ?? '') !== '' ? $data['hero_cta_link'] : null;
                $site->save();

                self::mergeScalarTranslations($data['hero_heading'] ?? [], SettingTranslationKeys::HERO_HEADING);
                self::mergeScalarTranslations($data['hero_subheading'] ?? [], SettingTranslationKeys::HERO_SUBHEADING);
                self::mergeScalarTranslations($data['hero_cta_text'] ?? [], SettingTranslationKeys::HERO_CTA_TEXT);
                break;

            case 'ticker_marquee':
                self::mergeScalarTranslations($data['announcement_ticker'] ?? [], SettingTranslationKeys::ANNOUNCEMENT_TICKER);

                foreach ($data['marquee_items'] ?? [] as $entry) {
                    $rawItems = is_array($entry['items'] ?? null) ? $entry['items'] : [];
                    $normalized = [];

                    foreach ($rawItems as $row) {
                        $trimmed = trim((string) $row);

                        if ($trimmed !== '') {
                            $normalized[] = $trimmed;
                        }
                    }

                    SettingTranslation::query()->updateOrCreate(
                        ['key' => SettingTranslationKeys::MARQUEE_ITEMS, 'language_id' => (int) $entry['language_id']],
                        ['value' => json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]'],
                    );
                }
                break;

            case 'stats':
                $site->stats_perkara_masuk = (int) $data['stats_perkara_masuk'];
                $site->stats_perkara_putus = (int) $data['stats_perkara_putus'];
                $site->stats_sidang_hari_ini = (int) $data['stats_sidang_hari_ini'];
                $site->stats_kunjungan = (int) $data['stats_kunjungan'];
                $site->save();

                self::mergeSingleSectionHeading('stats', $data['section_heading'] ?? []);
                break;

            case 'hours_agenda':
                foreach ($data['service_hours'] ?? [] as $entry) {
                    $rawRows = is_array($entry['rows'] ?? null) ? $entry['rows'] : [];
                    $normalized = [];

                    foreach ($rawRows as $row) {
                        if (! is_array($row)) {
                            continue;
                        }

                        $label = trim((string) ($row['label'] ?? ''));

                        if ($label === '') {
                            continue;
                        }

                        $note = isset($row['note']) && trim((string) $row['note']) !== ''
                            ? trim((string) $row['note'])
                            : null;

                        $item = [
                            'label' => $label,
                            'hours' => trim((string) ($row['hours'] ?? '')),
                            'closed' => (bool) ($row['closed'] ?? false),
                        ];

                        if ($note !== null) {
                            $item['note'] = $note;
                        }

                        $normalized[] = $item;
                    }

                    SettingTranslation::query()->updateOrCreate(
                        ['key' => SettingTranslationKeys::SERVICE_HOURS, 'language_id' => (int) $entry['language_id']],
                        ['value' => json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]'],
                    );
                }

                self::mergeScalarTranslations($data['service_hours_note'] ?? [], SettingTranslationKeys::SERVICE_HOURS_NOTE);
                self::mergeSingleSectionHeading('hours_agenda', $data['section_heading'] ?? []);
                break;

            case 'cta_putusan':
                $site->direktori_putusan_url = ($data['direktori_putusan_url'] ?? '') !== ''
                    ? $data['direktori_putusan_url']
                    : null;
                $site->save();

                self::mergeScalarTranslations($data['direktori_putusan_title'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE);
                self::mergeScalarTranslations($data['direktori_putusan_description'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION);
                self::mergeScalarTranslations($data['direktori_putusan_cta'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA);
                break;

            case 'survey':
                $site->survey_skm = (float) $data['survey_skm'];
                $site->survey_spak = (float) $data['survey_spak'];
                $site->survey_spkp = (float) $data['survey_spkp'];
                $site->survey_respondents = (int) $data['survey_respondents'];
                $site->survey_period = ($data['survey_period'] ?? '') !== '' ? $data['survey_period'] : null;
                $site->survey_url = ($data['survey_url'] ?? '') !== '' ? $data['survey_url'] : null;
                $site->save();

                self::mergeSingleSectionHeading('survey', $data['section_heading'] ?? []);
                break;

            default:
                // Bagian daftar konten/modul yang pengaturan teks judul section-nya dikelola di sini.
                self::mergeSingleSectionHeading($section, $data['section_heading'] ?? []);
                break;
        }

        setting_translated_flush_keys(SettingTranslationKeys::ALL);
        PublicLayoutProps::flushCache();

        activity('homepage')
            ->causedBy($request->user())
            ->event('updated')
            ->withProperties(['section' => $section])
            ->log("Bagian beranda [{$section}] diperbarui");

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Bagian beranda berhasil disimpan.',
        ]);

        return back()->with('success', 'Bagian beranda berhasil disimpan.');
    }

    /**
     * Gabungkan judul/subjudul satu section tanpa menimpa section lain atau bahasa lain.
     *
     * @param  list<array{language_id: int, eyebrow?: ?string, title?: ?string, subtitle?: ?string}>  $entries
     */
    private static function mergeSingleSectionHeading(string $sectionKey, array $entries): void
    {
        foreach ($entries as $entry) {
            $languageId = (int) $entry['language_id'];
            $existingRaw = SettingTranslation::query()
                ->where('key', SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)
                ->where('language_id', $languageId)
                ->value('value');

            $decoded = is_string($existingRaw) ? json_decode($existingRaw, true) : [];
            $rowsByKey = collect(is_array($decoded) ? $decoded : [])
                ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']) && $row['key'] !== '')
                ->keyBy(fn (array $row): string => (string) $row['key']);

            $eyebrow = trim((string) ($entry['eyebrow'] ?? ''));
            $title = trim((string) ($entry['title'] ?? ''));
            $subtitle = trim((string) ($entry['subtitle'] ?? ''));

            $rowsByKey->put($sectionKey, [
                'key' => $sectionKey,
                'eyebrow' => $eyebrow !== '' ? $eyebrow : null,
                'title' => $title !== '' ? $title : null,
                'subtitle' => $subtitle !== '' ? $subtitle : null,
            ]);

            SettingTranslation::query()->updateOrCreate(
                ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $languageId],
                ['value' => json_encode($rowsByKey->values()->all(), JSON_UNESCAPED_UNICODE) ?: '[]'],
            );
        }
    }

    /**
     * @param  list<array{language_id: int, value?: ?string}>  $entries
     */
    private static function mergeScalarTranslations(array $entries, string $key): void
    {
        foreach ($entries as $entry) {
            SettingTranslation::query()->updateOrCreate(
                ['key' => $key, 'language_id' => (int) $entry['language_id']],
                ['value' => ($entry['value'] ?? '') !== '' ? $entry['value'] : null],
            );
        }
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, string>
     */
    private static function mapScalar(Collection $languages, Collection $translations, string $key): array
    {
        return $languages->mapWithKeys(function (Language $language) use ($translations, $key): array {
            $item = $translations->get($key)?->firstWhere('language_id', $language->id);

            return [$language->id => $item !== null && $item->value !== null ? $item->value : ''];
        })->all();
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, list<string>>
     */
    private static function mapJsonList(Collection $languages, Collection $translations, string $key): array
    {
        return $languages->mapWithKeys(function (Language $language) use ($translations, $key): array {
            $raw = $translations->get($key)?->firstWhere('language_id', $language->id)?->value;
            $decoded = is_string($raw) ? json_decode($raw, true) : null;

            return [$language->id => is_array($decoded) ? array_values(array_map(strval(...), $decoded)) : []];
        })->all();
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, list<array{label: string, hours: string, note: ?string, closed: bool}>>
     */
    private static function mapServiceHours(Collection $languages, Collection $translations): array
    {
        return $languages->mapWithKeys(function (Language $language) use ($translations): array {
            $raw = $translations->get(SettingTranslationKeys::SERVICE_HOURS)?->firstWhere('language_id', $language->id)?->value;
            $decoded = is_string($raw) ? json_decode($raw, true) : [];

            $rows = is_array($decoded)
                ? array_values(collect($decoded)
                    ->filter(fn (mixed $row): bool => is_array($row))
                    ->map(fn (array $row): array => [
                        'label' => (string) ($row['label'] ?? ''),
                        'hours' => (string) ($row['hours'] ?? ''),
                        'note' => isset($row['note']) && $row['note'] !== '' ? (string) $row['note'] : null,
                        'closed' => (bool) ($row['closed'] ?? false),
                    ])
                    ->all())
                : [];

            return [$language->id => $rows];
        })->all();
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<string, array<int, array{eyebrow: string, title: string, subtitle: string}>>
     */
    private static function mapSectionTextsByKey(Collection $languages, Collection $translations): array
    {
        $bySection = [];

        foreach ($languages as $language) {
            $raw = $translations->get(SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)?->firstWhere('language_id', $language->id)?->value;
            $decoded = is_string($raw) ? json_decode($raw, true) : [];

            if (! is_array($decoded)) {
                continue;
            }

            foreach ($decoded as $row) {
                if (! is_array($row) || ! isset($row['key'])) {
                    continue;
                }

                $secKey = (string) $row['key'];
                $bySection[$secKey][$language->id] = [
                    'eyebrow' => (string) ($row['eyebrow'] ?? ''),
                    'title' => (string) ($row['title'] ?? ''),
                    'subtitle' => (string) ($row['subtitle'] ?? ''),
                ];
            }
        }

        return $bySection;
    }
}
