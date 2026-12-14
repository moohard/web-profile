<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SiteSettingsRequest;
use App\Http\Requests\Admin\SiteSettingsSectionRequest;
use App\Models\Language;
use App\Models\SettingTranslation;
use App\Services\Media\MediaReferenceGuard;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Settings\WhatsappSettings;
use App\Support\PublicLayoutProps;
use App\Support\SettingTranslationKeys;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(?Request $request = null): Response
    {
        $initialTab = $request !== null ? ($request->string('tab')->value() ?: 'identity') : 'identity';

        return Inertia::render(
            'admin/settings/index',
            $this->buildSettingsPayload(
                canAccessSystem: true,
                initialTab: $initialTab,
            ),
        );
    }

    /**
     * Halaman Identitas & Kontak Website yang juga dapat diakses Pengelola Website.
     */
    public function websiteSettings(Request $request): Response
    {
        $canAccessSystem = $request->user()?->can('admin.access-system') ?? false;

        return Inertia::render(
            'admin/settings/index',
            $this->buildSettingsPayload(
                canAccessSystem: $canAccessSystem,
                initialTab: $request->string('tab')->value() ?: 'identity',
            ),
        );
    }

    /**
     * Simpan satu bagian pengaturan situs secara parsial tanpa menimpa bagian lain.
     */
    public function updateSection(
        SiteSettingsSectionRequest $request,
        string $section,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        abort_unless(in_array($section, SiteSettingsSectionRequest::SUPPORTED_SECTIONS, true), 404);

        $data = $request->validated();

        DB::transaction(function () use ($section, $data, $mediaReferenceGuard): void {
            $site = app(SiteSettings::class);
            $seo = app(SeoSettings::class);
            $whatsapp = app(WhatsappSettings::class);

            switch ($section) {
                case 'identity':
                    $site->site_name = (string) $data['site_name'];
                    $site->logo_path = ($data['logo_path'] ?? '') !== '' ? $data['logo_path'] : null;
                    $site->favicon_path = ($data['favicon_path'] ?? '') !== '' ? $data['favicon_path'] : null;
                    $site->save();

                    foreach ($data['footer_text'] ?? [] as $footerText) {
                        SettingTranslation::query()->updateOrCreate(
                            ['key' => SettingTranslationKeys::FOOTER_TEXT, 'language_id' => (int) $footerText['language_id']],
                            ['value' => ($footerText['value'] ?? '') !== '' ? $footerText['value'] : null],
                        );
                    }
                    break;

                case 'contact':
                    $site->address = ($data['address'] ?? '') !== '' ? $data['address'] : null;
                    $site->phone = (string) ($data['phone'] ?? '');
                    $site->email = ($data['email'] ?? '') !== '' ? $data['email'] : null;
                    $site->social_links = array_filter($data['social_links'] ?? [], fn (?string $v): bool => $v !== null && $v !== '');
                    $site->maps_embed = ($data['maps_embed'] ?? '') !== '' ? $data['maps_embed'] : null;
                    $site->contact_notification_email = ($data['contact_notification_email'] ?? '') !== '' ? $data['contact_notification_email'] : null;
                    $site->ecourt_url = ($data['ecourt_url'] ?? '') !== '' ? $data['ecourt_url'] : null;
                    $site->save();

                    $whatsapp->number = (string) ($data['whatsapp_number'] ?? '');
                    $whatsapp->enabled = (bool) $data['whatsapp_enabled'];
                    $whatsapp->default_message = (string) ($data['whatsapp_default_message'] ?? '');
                    $whatsapp->save();

                    self::saveScalarTranslations($data['footer_cta_eyebrow'] ?? [], SettingTranslationKeys::FOOTER_CTA_EYEBROW);
                    self::saveScalarTranslations($data['footer_cta_title'] ?? [], SettingTranslationKeys::FOOTER_CTA_TITLE);
                    self::saveScalarTranslations($data['footer_cta_subtitle'] ?? [], SettingTranslationKeys::FOOTER_CTA_SUBTITLE);
                    self::saveScalarTranslations($data['footer_cta_ecourt'] ?? [], SettingTranslationKeys::FOOTER_CTA_ECOURT);
                    self::saveScalarTranslations($data['footer_cta_complaint'] ?? [], SettingTranslationKeys::FOOTER_CTA_COMPLAINT);
                    break;

                case 'seo':
                    $seo->default_meta_title = ($data['default_meta_title'] ?? '') !== '' ? $data['default_meta_title'] : null;
                    $seo->default_meta_description = ($data['default_meta_description'] ?? '') !== '' ? $data['default_meta_description'] : null;
                    $seo->og_default_image_path = ($data['og_default_image_path'] ?? '') !== '' ? $data['og_default_image_path'] : null;
                    $seo->default_og_type = (string) $data['default_og_type'];
                    $seo->save();
                    break;

                case 'system':
                    $site->retention_contact_months = (int) $data['retention_contact_months'];
                    $site->retention_rating_months = (int) $data['retention_rating_months'];
                    $site->save();
                    break;
            }

            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        setting_translated_flush_keys(SettingTranslationKeys::ALL);
        PublicLayoutProps::flushCache();

        activity('settings')
            ->causedBy($request->user())
            ->event('updated')
            ->withProperties(['section' => $section])
            ->log("Pengaturan situs bagian [{$section}] diperbarui");

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Bagian pengaturan berhasil disimpan.']);

        return back()->with('success', 'Bagian pengaturan berhasil disimpan.');
    }

    public function update(SiteSettingsRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $site = app(SiteSettings::class);
            $seo = app(SeoSettings::class);
            $whatsapp = app(WhatsappSettings::class);

            $site->site_name = $data['site_name'];
            $site->logo_path = $data['logo_path'] ?? null;
            $site->favicon_path = $data['favicon_path'] ?? null;
            $site->address = $data['address'] ?? null;
            $site->phone = $data['phone'] ?? '';
            $site->email = $data['email'] ?? null;
            $site->social_links = $data['social_links'] ?? [];
            $site->maps_embed = $data['maps_embed'] ?? null;
            $site->contact_notification_email = $data['contact_notification_email'] ?? null;
            $site->hero_enabled = (bool) $data['hero_enabled'];
            $site->hero_media_type = $data['hero_media_type'] ?? 'image';
            $site->hero_media_path = $data['hero_media_path'] ?? null;
            $site->hero_cta_link = $data['hero_cta_link'] ?? null;
            $site->stats_perkara_masuk = $data['stats_perkara_masuk'];
            $site->stats_perkara_putus = $data['stats_perkara_putus'];
            $site->stats_sidang_hari_ini = $data['stats_sidang_hari_ini'];
            $site->stats_kunjungan = $data['stats_kunjungan'];
            $site->survey_skm = (float) $data['survey_skm'];
            $site->survey_spak = (float) $data['survey_spak'];
            $site->survey_spkp = (float) $data['survey_spkp'];
            $site->survey_respondents = (int) $data['survey_respondents'];
            $site->survey_period = $data['survey_period'] ?? null;
            $site->survey_url = $data['survey_url'] ?? null;
            $site->direktori_putusan_url = $data['direktori_putusan_url'] ?? null;
            $site->ecourt_url = $data['ecourt_url'] ?? null;
            $site->retention_contact_months = (int) $data['retention_contact_months'];
            $site->retention_rating_months = (int) $data['retention_rating_months'];
            $site->save();

            $seo->default_meta_title = $data['default_meta_title'] ?? null;
            $seo->default_meta_description = $data['default_meta_description'] ?? null;
            $seo->og_default_image_path = $data['og_default_image_path'] ?? null;
            $seo->default_og_type = $data['default_og_type'];
            $seo->save();

            $whatsapp->number = $data['whatsapp_number'] ?? '';
            $whatsapp->enabled = (bool) $data['whatsapp_enabled'];
            $whatsapp->default_message = $data['whatsapp_default_message'] ?? '';
            $whatsapp->save();

            self::saveScalarTranslations($data['hero_heading'] ?? [], SettingTranslationKeys::HERO_HEADING);
            self::saveScalarTranslations($data['hero_subheading'] ?? [], SettingTranslationKeys::HERO_SUBHEADING);
            self::saveScalarTranslations($data['hero_cta_text'] ?? [], SettingTranslationKeys::HERO_CTA_TEXT);
            self::saveScalarTranslations($data['announcement_ticker'] ?? [], SettingTranslationKeys::ANNOUNCEMENT_TICKER);
            self::saveScalarTranslations($data['service_hours_note'] ?? [], SettingTranslationKeys::SERVICE_HOURS_NOTE);
            self::saveScalarTranslations($data['direktori_putusan_title'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE);
            self::saveScalarTranslations($data['direktori_putusan_description'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION);
            self::saveScalarTranslations($data['direktori_putusan_cta'] ?? [], SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA);
            self::saveScalarTranslations($data['footer_cta_eyebrow'] ?? [], SettingTranslationKeys::FOOTER_CTA_EYEBROW);
            self::saveScalarTranslations($data['footer_cta_title'] ?? [], SettingTranslationKeys::FOOTER_CTA_TITLE);
            self::saveScalarTranslations($data['footer_cta_subtitle'] ?? [], SettingTranslationKeys::FOOTER_CTA_SUBTITLE);
            self::saveScalarTranslations($data['footer_cta_ecourt'] ?? [], SettingTranslationKeys::FOOTER_CTA_ECOURT);
            self::saveScalarTranslations($data['footer_cta_complaint'] ?? [], SettingTranslationKeys::FOOTER_CTA_COMPLAINT);

            foreach ($data['footer_text'] as $footerText) {
                SettingTranslation::updateOrCreate(
                    ['key' => SettingTranslationKeys::FOOTER_TEXT, 'language_id' => $footerText['language_id']],
                    ['value' => $footerText['value'] ?: null],
                );
            }

            foreach ($data['marquee_items'] ?? [] as $entry) {
                SettingTranslation::updateOrCreate(
                    ['key' => SettingTranslationKeys::MARQUEE_ITEMS, 'language_id' => $entry['language_id']],
                    ['value' => self::encodeStringList($entry['items'] ?? [])],
                );
            }

            foreach ($data['service_hours'] ?? [] as $entry) {
                SettingTranslation::updateOrCreate(
                    ['key' => SettingTranslationKeys::SERVICE_HOURS, 'language_id' => $entry['language_id']],
                    ['value' => self::encodeServiceHours($entry['rows'] ?? [])],
                );
            }

            foreach ($data['homepage_section_texts'] ?? [] as $entry) {
                SettingTranslation::updateOrCreate(
                    ['key' => SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS, 'language_id' => $entry['language_id']],
                    ['value' => self::encodeSectionTexts($entry['rows'] ?? [])],
                );
            }

            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        setting_translated_flush_keys(SettingTranslationKeys::ALL);
        PublicLayoutProps::flushCache();

        activity('settings')
            ->causedBy($request->user())
            ->event('updated')
            ->log('Pengaturan situs diperbarui');

        return back()->with('success', 'Pengaturan situs disimpan.');
    }

    /** @return array<string, mixed> */
    private function buildSettingsPayload(bool $canAccessSystem, string $initialTab): array
    {
        $site = app(SiteSettings::class);
        $seo = app(SeoSettings::class);
        $whatsapp = app(WhatsappSettings::class);
        $languages = Language::active()->get(['id', 'code', 'name']);
        $translations = SettingTranslation::query()
            ->whereIn('key', SettingTranslationKeys::ALL)
            ->whereIn('language_id', $languages->pluck('id'))
            ->get()
            ->groupBy('key');

        return [
            'canAccessSystem' => $canAccessSystem,
            'initialTab' => $initialTab,
            'site' => [
                'site_name' => $site->site_name,
                'logo_path' => $site->logo_path,
                'favicon_path' => $site->favicon_path,
                'address' => $site->address,
                'phone' => $site->phone,
                'email' => $site->email,
                'social_links' => $site->social_links,
                'maps_embed' => $site->maps_embed,
                'contact_notification_email' => $site->contact_notification_email,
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
                'ecourt_url' => $site->ecourt_url,
                'retention_contact_months' => $canAccessSystem ? $site->retention_contact_months : 0,
                'retention_rating_months' => $canAccessSystem ? $site->retention_rating_months : 0,
            ],
            'translations' => [
                'hero_heading' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_HEADING),
                'hero_subheading' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_SUBHEADING),
                'hero_cta_text' => self::mapScalar($languages, $translations, SettingTranslationKeys::HERO_CTA_TEXT),
                'announcement_ticker' => self::mapScalar($languages, $translations, SettingTranslationKeys::ANNOUNCEMENT_TICKER),
                'service_hours_note' => self::mapScalar($languages, $translations, SettingTranslationKeys::SERVICE_HOURS_NOTE),
                'marquee_items' => self::mapJsonList($languages, $translations, SettingTranslationKeys::MARQUEE_ITEMS),
                'service_hours' => self::mapServiceHours($languages, $translations),
                'homepage_section_texts' => self::mapSectionTexts($languages, $translations),
                'direktori_putusan_title' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE),
                'direktori_putusan_description' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION),
                'direktori_putusan_cta' => self::mapScalar($languages, $translations, SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA),
                'footer_cta_eyebrow' => self::mapScalar($languages, $translations, SettingTranslationKeys::FOOTER_CTA_EYEBROW),
                'footer_cta_title' => self::mapScalar($languages, $translations, SettingTranslationKeys::FOOTER_CTA_TITLE),
                'footer_cta_subtitle' => self::mapScalar($languages, $translations, SettingTranslationKeys::FOOTER_CTA_SUBTITLE),
                'footer_cta_ecourt' => self::mapScalar($languages, $translations, SettingTranslationKeys::FOOTER_CTA_ECOURT),
                'footer_cta_complaint' => self::mapScalar($languages, $translations, SettingTranslationKeys::FOOTER_CTA_COMPLAINT),
            ],
            'seo' => [
                'default_meta_title' => $canAccessSystem ? $seo->default_meta_title : null,
                'default_meta_description' => $canAccessSystem ? $seo->default_meta_description : null,
                'og_default_image_path' => $canAccessSystem ? $seo->og_default_image_path : null,
                'default_og_type' => $canAccessSystem ? $seo->default_og_type : 'website',
            ],
            'footerText' => $languages->map(fn (Language $language): array => [
                'language_id' => $language->id,
                'value' => $translations->get(SettingTranslationKeys::FOOTER_TEXT)?->firstWhere('language_id', $language->id)->value ?? '',
            ])->all(),
            'whatsapp' => [
                'number' => $whatsapp->number,
                'enabled' => $whatsapp->enabled,
                'default_message' => $whatsapp->default_message,
            ],
            'languages' => $languages,
        ];
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, string>
     */
    private static function mapScalar($languages, $translations, string $key): array
    {
        return $languages->mapWithKeys(fn (Language $language): array => [
            $language->id => $translations->get($key)?->firstWhere('language_id', $language->id)->value ?? '',
        ])->all();
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, list<string>>
     */
    private static function mapJsonList($languages, $translations, string $key): array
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
     * @return array<int, list<array{label: string, hours: string, note: string|null, closed: bool}>>
     */
    private static function mapServiceHours($languages, $translations): array
    {
        return $languages->mapWithKeys(function (Language $language) use ($translations): array {
            $raw = $translations->get(SettingTranslationKeys::SERVICE_HOURS)?->firstWhere('language_id', $language->id)?->value;

            return [$language->id => self::decodeServiceHours(is_string($raw) ? $raw : '[]')];
        })->all();
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @param  Collection<int|string, EloquentCollection<int, SettingTranslation>>  $translations
     * @return array<int, list<array{key: string, eyebrow: string|null, title: string|null, subtitle: string|null}>>
     */
    private static function mapSectionTexts($languages, $translations): array
    {
        return $languages->mapWithKeys(function (Language $language) use ($translations): array {
            $raw = $translations->get(SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS)?->firstWhere('language_id', $language->id)?->value;

            return [$language->id => self::decodeSectionTexts(is_string($raw) ? $raw : '[]')];
        })->all();
    }

    /** @param  list<array{language_id: int, value: ?string}>  $entries */
    private static function saveScalarTranslations(array $entries, string $key): void
    {
        foreach ($entries as $entry) {
            SettingTranslation::updateOrCreate(
                ['key' => $key, 'language_id' => $entry['language_id']],
                ['value' => ($entry['value'] ?? '') !== '' ? $entry['value'] : null],
            );
        }
    }

    /** @param  list<string>  $rows */
    private static function encodeStringList(array $rows): string
    {
        $normalized = collect($rows)->map(fn (mixed $row): string => trim((string) $row))->filter()->values()->all();

        return json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]';
    }

    /** @return list<array{label: string, hours: string, note: ?string, closed: bool}> */
    private static function decodeServiceHours(string $json): array
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return [];
        }

        return array_values(collect($decoded)
            ->filter(fn (mixed $row): bool => is_array($row))
            ->map(fn (array $row): array => [
                'label' => (string) ($row['label'] ?? ''),
                'hours' => (string) ($row['hours'] ?? ''),
                'note' => isset($row['note']) && $row['note'] !== '' ? (string) $row['note'] : null,
                'closed' => (bool) ($row['closed'] ?? false),
            ])
            ->all());
    }

    /** @param  list<array{label?: string, hours?: string, note?: ?string, closed?: bool}>  $rows */
    private static function encodeServiceHours(array $rows): string
    {
        $normalized = collect($rows)
            ->map(fn (array $row): array => [
                'label' => trim((string) ($row['label'] ?? '')),
                'hours' => trim((string) ($row['hours'] ?? '')),
                'note' => isset($row['note']) && trim((string) $row['note']) !== '' ? trim((string) $row['note']) : null,
                'closed' => (bool) ($row['closed'] ?? false),
            ])
            ->filter(fn (array $row): bool => $row['label'] !== '')
            ->map(function (array $row): array {
                if ($row['note'] === null) {
                    unset($row['note']);
                }

                return $row;
            })
            ->values()
            ->all();

        return json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]';
    }

    /** @return list<array{key: string, eyebrow: ?string, title: ?string, subtitle: ?string}> */
    private static function decodeSectionTexts(string $json): array
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return [];
        }

        return array_values(collect($decoded)
            ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']))
            ->map(fn (array $row): array => [
                'key' => (string) $row['key'],
                'eyebrow' => isset($row['eyebrow']) && $row['eyebrow'] !== '' ? (string) $row['eyebrow'] : null,
                'title' => isset($row['title']) && $row['title'] !== '' ? (string) $row['title'] : null,
                'subtitle' => isset($row['subtitle']) && $row['subtitle'] !== '' ? (string) $row['subtitle'] : null,
            ])
            ->all());
    }

    /** @param  list<array{key?: string, eyebrow?: ?string, title?: ?string, subtitle?: ?string}>  $rows */
    private static function encodeSectionTexts(array $rows): string
    {
        $normalized = collect($rows)
            ->filter(fn (mixed $row): bool => ($row['key'] ?? '') !== '')
            ->map(fn (array $row): array => [
                'key' => (string) $row['key'],
                'eyebrow' => trim((string) ($row['eyebrow'] ?? '')) !== '' ? trim((string) $row['eyebrow']) : null,
                'title' => trim((string) ($row['title'] ?? '')) !== '' ? trim((string) $row['title']) : null,
                'subtitle' => trim((string) ($row['subtitle'] ?? '')) !== '' ? trim((string) $row['subtitle']) : null,
            ])
            ->values()
            ->all();

        return json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]';
    }
}
