<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Language;
use App\Models\SettingTranslation;
use App\Settings\SiteSettings;
use App\Support\SettingTranslationKeys;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('settings:migrate-to-translations')]
#[Description('Salin teks SiteSettings ke setting_translations untuk bahasa default (id)')]
class MigrateSiteSettingsToTranslations extends Command
{
    public function handle(): int
    {
        $languageId = Language::defaultModel()->id;
        $site = app(SiteSettings::class);

        $scalarMappings = [
            SettingTranslationKeys::HERO_HEADING => $site->hero_heading,
            SettingTranslationKeys::HERO_SUBHEADING => $site->hero_subheading,
            SettingTranslationKeys::HERO_CTA_TEXT => $site->hero_cta_text,
            SettingTranslationKeys::ANNOUNCEMENT_TICKER => $site->announcement_ticker,
            SettingTranslationKeys::SERVICE_HOURS_NOTE => $site->service_hours_note,
            SettingTranslationKeys::HOME_SEO_TITLE => 'Beranda',
        ];

        foreach ($scalarMappings as $key => $value) {
            if ($value !== null && $value !== '') {
                SettingTranslation::updateOrCreate(
                    ['key' => $key, 'language_id' => $languageId],
                    ['value' => $value],
                );
            }
        }

        $jsonMappings = [
            SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS => $site->homepage_section_texts_json,
            SettingTranslationKeys::MARQUEE_ITEMS => $site->marquee_items_json,
            SettingTranslationKeys::SERVICE_HOURS => $this->normalizeServiceHoursJson($site->service_hours_json),
        ];

        foreach ($jsonMappings as $key => $json) {
            if ($json !== null && $json !== '' && $json !== '[]') {
                SettingTranslation::updateOrCreate(
                    ['key' => $key, 'language_id' => $languageId],
                    ['value' => $json],
                );
            }
        }

        setting_translated_flush_keys(SettingTranslationKeys::HOMEPAGE_KEYS);

        $this->info('SiteSettings teks homepage disalin ke setting_translations (id).');

        return self::SUCCESS;
    }

    private function normalizeServiceHoursJson(string $json): string
    {
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            return $json;
        }

        $normalized = collect($decoded)
            ->filter(fn (mixed $row): bool => is_array($row))
            ->map(function (array $row): array {
                $hours = (string) ($row['hours'] ?? '');
                $closed = (bool) ($row['closed'] ?? false);

                if (! $closed && strcasecmp(trim($hours), 'Tutup') === 0) {
                    $closed = true;
                }

                $result = [
                    'label' => (string) ($row['label'] ?? ''),
                    'hours' => $hours,
                    'closed' => $closed,
                ];

                if (isset($row['note']) && $row['note'] !== '') {
                    $result['note'] = (string) $row['note'];
                }

                return $result;
            })
            ->values()
            ->all();

        return json_encode($normalized, JSON_UNESCAPED_UNICODE) ?: '[]';
    }
}
