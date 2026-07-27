<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SiteSettingsRequest;
use App\Models\Language;
use App\Models\SettingTranslation;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Settings\WhatsappSettings;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(): Response
    {
        $site = app(SiteSettings::class);
        $seo = app(SeoSettings::class);
        $whatsapp = app(WhatsappSettings::class);
        $languages = Language::active()->get(['id', 'code', 'name']);
        $footerText = SettingTranslation::query()
            ->where('key', 'site.footer_text')
            ->whereIn('language_id', $languages->pluck('id'))
            ->pluck('value', 'language_id');

        return Inertia::render('admin/settings/index', [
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
                'hero_heading' => $site->hero_heading,
                'hero_subheading' => $site->hero_subheading,
                'hero_cta_text' => $site->hero_cta_text,
                'hero_cta_link' => $site->hero_cta_link,
                'stats_perkara_masuk' => $site->stats_perkara_masuk,
                'stats_perkara_putus' => $site->stats_perkara_putus,
                'stats_sidang_hari_ini' => $site->stats_sidang_hari_ini,
                'stats_kunjungan' => $site->stats_kunjungan,
                'announcement_ticker' => $site->announcement_ticker,
                'service_hours' => self::decodeServiceHours($site->service_hours_json),
                'service_hours_note' => $site->service_hours_note,
                'survey_skm' => $site->survey_skm,
                'survey_spak' => $site->survey_spak,
                'survey_spkp' => $site->survey_spkp,
                'survey_respondents' => $site->survey_respondents,
                'survey_period' => $site->survey_period,
                'survey_url' => $site->survey_url,
                'direktori_putusan_url' => $site->direktori_putusan_url,
                'ecourt_url' => $site->ecourt_url,
                'marquee_items' => self::decodeStringList($site->marquee_items_json),
                'homepage_section_texts' => self::decodeSectionTexts($site->homepage_section_texts_json),
                'retention_contact_months' => $site->retention_contact_months,
                'retention_rating_months' => $site->retention_rating_months,
            ],
            'seo' => [
                'default_meta_title' => $seo->default_meta_title,
                'default_meta_description' => $seo->default_meta_description,
                'og_default_image_path' => $seo->og_default_image_path,
                'default_og_type' => $seo->default_og_type,
            ],
            'footerText' => $languages->map(fn (Language $language): array => [
                'language_id' => $language->id,
                'value' => $footerText->get($language->id) ?? '',
            ])->all(),
            'whatsapp' => [
                'number' => $whatsapp->number,
                'enabled' => $whatsapp->enabled,
                'default_message' => $whatsapp->default_message,
            ],
            'languages' => $languages,
        ]);
    }

    public function update(SiteSettingsRequest $request): RedirectResponse
    {
        $data = $request->validated();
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
        $site->hero_heading = $data['hero_heading'] ?? null;
        $site->hero_subheading = $data['hero_subheading'] ?? null;
        $site->hero_cta_text = $data['hero_cta_text'] ?? null;
        $site->hero_cta_link = $data['hero_cta_link'] ?? null;
        $site->stats_perkara_masuk = $data['stats_perkara_masuk'];
        $site->stats_perkara_putus = $data['stats_perkara_putus'];
        $site->stats_sidang_hari_ini = $data['stats_sidang_hari_ini'];
        $site->stats_kunjungan = $data['stats_kunjungan'];
        $site->announcement_ticker = $data['announcement_ticker'] ?? null;
        $site->service_hours_json = self::encodeServiceHours($data['service_hours'] ?? []);
        $site->service_hours_note = $data['service_hours_note'] ?? null;
        $site->survey_skm = (float) $data['survey_skm'];
        $site->survey_spak = (float) $data['survey_spak'];
        $site->survey_spkp = (float) $data['survey_spkp'];
        $site->survey_respondents = (int) $data['survey_respondents'];
        $site->survey_period = $data['survey_period'] ?? null;
        $site->survey_url = $data['survey_url'] ?? null;
        $site->direktori_putusan_url = $data['direktori_putusan_url'] ?? null;
        $site->ecourt_url = $data['ecourt_url'] ?? null;
        $site->marquee_items_json = self::encodeStringList($data['marquee_items'] ?? []);
        $site->homepage_section_texts_json = self::encodeSectionTexts($data['homepage_section_texts'] ?? []);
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

        foreach ($data['footer_text'] as $footerText) {
            SettingTranslation::updateOrCreate(
                ['key' => 'site.footer_text', 'language_id' => $footerText['language_id']],
                ['value' => $footerText['value'] ?: null],
            );
        }

        setting_translated_flush('site.footer_text');
        PublicLayoutProps::flushCache();

        activity('settings')
            ->causedBy($request->user())
            ->event('updated')
            ->log('Pengaturan situs diperbarui');

        return back()->with('success', 'Pengaturan situs disimpan.');
    }

    /**
     * @return list<string>
     */
    private static function decodeStringList(string $json): array
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return [];
        }

        return collect($decoded)
            ->map(fn (mixed $row): string => trim((string) $row))
            ->filter(fn (string $row): bool => $row !== '')
            ->values()
            ->all();
    }

    /**
     * @param  list<string>  $rows
     */
    private static function encodeStringList(array $rows): string
    {
        $normalized = collect($rows)
            ->map(fn (mixed $row): string => trim((string) $row))
            ->filter(fn (string $row): bool => $row !== '')
            ->values()
            ->all();

        return json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]';
    }

    /**
     * @return list<array{label: string, hours: string, note: ?string}>
     */
    private static function decodeServiceHours(string $json): array
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return [];
        }

        return collect($decoded)
            ->filter(fn (mixed $row): bool => is_array($row))
            ->map(fn (array $row): array => [
                'label' => (string) ($row['label'] ?? ''),
                'hours' => (string) ($row['hours'] ?? ''),
                'note' => isset($row['note']) && $row['note'] !== ''
                    ? (string) $row['note']
                    : null,
            ])
            ->values()
            ->all();
    }

    /**
     * @param  list<array{label?: string, hours?: string, note?: ?string}>  $rows
     */
    private static function encodeServiceHours(array $rows): string
    {
        $normalized = collect($rows)
            ->map(fn (array $row): array => [
                'label' => trim((string) ($row['label'] ?? '')),
                'hours' => trim((string) ($row['hours'] ?? '')),
                'note' => isset($row['note']) && trim((string) $row['note']) !== ''
                    ? trim((string) $row['note'])
                    : null,
            ])
            ->filter(fn (array $row): bool => $row['label'] !== '' && $row['hours'] !== '')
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

    /**
     * @return list<array{key: string, eyebrow: ?string, title: ?string, subtitle: ?string}>
     */
    private static function decodeSectionTexts(string $json): array
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return [];
        }

        return collect($decoded)
            ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']))
            ->map(fn (array $row): array => [
                'key' => (string) $row['key'],
                'eyebrow' => isset($row['eyebrow']) && $row['eyebrow'] !== '' ? (string) $row['eyebrow'] : null,
                'title' => isset($row['title']) && $row['title'] !== '' ? (string) $row['title'] : null,
                'subtitle' => isset($row['subtitle']) && $row['subtitle'] !== '' ? (string) $row['subtitle'] : null,
            ])
            ->values()
            ->all();
    }

    /**
     * @param  list<array{key?: string, eyebrow?: ?string, title?: ?string, subtitle?: ?string}>  $rows
     */
    private static function encodeSectionTexts(array $rows): string
    {
        $normalized = collect($rows)
            ->filter(fn (mixed $row): bool => is_array($row) && ($row['key'] ?? '') !== '')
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
