<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Language;
use App\Models\SettingTranslation;
use App\Support\SettingTranslationKeys;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Lang;

class SettingTranslationEnSeeder extends Seeder
{
    public function run(): void
    {
        $english = Language::query()->where('code', 'en')->first();

        if ($english === null) {
            return;
        }

        $strings = Lang::get('public', [], 'en');

        if (! is_array($strings)) {
            return;
        }

        $scalar = [
            SettingTranslationKeys::HERO_HEADING => $strings['hero']['default_heading'] ?? null,
            SettingTranslationKeys::HERO_SUBHEADING => $strings['hero']['default_subheading'] ?? null,
            SettingTranslationKeys::HERO_CTA_TEXT => 'View services',
            SettingTranslationKeys::ANNOUNCEMENT_TICKER => 'Welcome. Avoid fixers. Use e-Court for online registration.',
            SettingTranslationKeys::SERVICE_HOURS_NOTE => 'Closed on national holidays.',
            SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE => $strings['cta']['title'] ?? null,
            SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION => $strings['cta']['description'] ?? null,
            SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA => $strings['cta']['cta_label'] ?? null,
            SettingTranslationKeys::FOOTER_CTA_EYEBROW => $strings['footer']['cta_eyebrow'] ?? null,
            SettingTranslationKeys::FOOTER_CTA_TITLE => $strings['footer']['cta_title'] ?? null,
            SettingTranslationKeys::FOOTER_CTA_SUBTITLE => null,
            SettingTranslationKeys::FOOTER_CTA_ECOURT => $strings['footer']['cta_ecourt'] ?? null,
            SettingTranslationKeys::FOOTER_CTA_COMPLAINT => $strings['footer']['cta_complaint'] ?? null,
            SettingTranslationKeys::HOME_SEO_TITLE => 'Home',
        ];

        foreach ($scalar as $key => $value) {
            if ($value === null || $value === '') {
                continue;
            }

            SettingTranslation::updateOrCreate(
                ['key' => $key, 'language_id' => $english->id],
                ['value' => $value],
            );
        }

        SettingTranslation::updateOrCreate(
            ['key' => SettingTranslationKeys::MARQUEE_ITEMS, 'language_id' => $english->id],
            ['value' => json_encode([
                'Online Case Registration (E-Court)',
                'Legal Aid Post (Posbakum)',
                'SIPP Application & Case Information',
            ], JSON_UNESCAPED_UNICODE)],
        );

        SettingTranslation::updateOrCreate(
            ['key' => SettingTranslationKeys::SERVICE_HOURS, 'language_id' => $english->id],
            ['value' => json_encode([
                ['label' => 'Mon – Thu', 'hours' => '08.00 – 16.30', 'note' => 'Break 12.00–13.00', 'closed' => false],
                ['label' => 'Fri', 'hours' => '08.00 – 16.30', 'note' => 'Break 11.30–13.00', 'closed' => false],
                ['label' => 'Sat – Sun', 'hours' => 'Closed', 'closed' => true],
            ], JSON_UNESCAPED_UNICODE)],
        );

        setting_translated_flush_keys(SettingTranslationKeys::HOMEPAGE_KEYS);
    }
}
