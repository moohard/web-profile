<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Rules\SafeMapsEmbed;
use App\Rules\SafeUrl;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SiteSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('admin.access-system') ?? false;
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'site_name' => ['required', 'string', 'max:255'],
            'logo_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'favicon_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'address' => ['nullable', 'string', 'max:2000'],
            'phone' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'social_links' => ['nullable', 'array'],
            'social_links.*' => ['nullable', 'string', 'max:2048', new SafeUrl(allowRelative: false)],
            'maps_embed' => ['nullable', 'string', 'max:10000', new SafeMapsEmbed],
            'contact_notification_email' => ['nullable', 'email', 'max:255'],
            'default_meta_title' => ['nullable', 'string', 'max:255'],
            'default_meta_description' => ['nullable', 'string', 'max:1000'],
            'og_default_image_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'default_og_type' => ['required', 'in:website,article,profile'],
            'footer_text' => ['required', 'array'],
            'footer_text.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_text.*.value' => ['nullable', 'string', 'max:5000'],
            'whatsapp_number' => ['nullable', 'string', 'max:32'],
            'whatsapp_enabled' => ['required', 'boolean'],
            'whatsapp_default_message' => ['nullable', 'string', 'max:1000'],
            'hero_enabled' => ['required', 'boolean'],
            'hero_media_type' => ['required_if:hero_enabled,true', 'in:image,video'],
            'hero_media_path' => [
                'nullable',
                'string',
                'max:2048',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if ($value === null || ! is_string($value)) {
                        return;
                    }

                    $path = strtolower($value);

                    if (! str_starts_with($value, '/') || str_starts_with($value, '//') || str_contains($value, '..') || str_contains($path, 'javascript:') || str_contains($path, 'data:')) {
                        $fail('Path media hero harus berupa path relatif yang aman.');
                    }
                },
            ],
            'hero_cta_link' => [
                'nullable',
                'string',
                'max:2048',
                new SafeUrl(requireHttps: true),
            ],
            'hero_heading' => ['required', 'array'],
            'hero_heading.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'hero_heading.*.value' => ['nullable', 'string', 'max:160'],
            'hero_subheading' => ['required', 'array'],
            'hero_subheading.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'hero_subheading.*.value' => ['nullable', 'string', 'max:500'],
            'hero_cta_text' => ['required', 'array'],
            'hero_cta_text.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'hero_cta_text.*.value' => ['nullable', 'string', 'max:80'],
            'stats_perkara_masuk' => ['required', 'integer', 'min:0'],
            'stats_perkara_putus' => ['required', 'integer', 'min:0'],
            'stats_sidang_hari_ini' => ['required', 'integer', 'min:0'],
            'stats_kunjungan' => ['required', 'integer', 'min:0'],
            'retention_contact_months' => ['required', 'integer', 'min:0', 'max:120'],
            'retention_rating_months' => ['required', 'integer', 'min:0', 'max:120'],
            'announcement_ticker' => ['required', 'array'],
            'announcement_ticker.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'announcement_ticker.*.value' => ['nullable', 'string', 'max:1000'],
            'service_hours' => ['required', 'array'],
            'service_hours.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'service_hours.*.rows' => ['nullable', 'array', 'max:14'],
            'service_hours.*.rows.*.label' => ['required_with:service_hours.*.rows', 'string', 'max:80'],
            'service_hours.*.rows.*.hours' => ['required_with:service_hours.*.rows', 'string', 'max:80'],
            'service_hours.*.rows.*.note' => ['nullable', 'string', 'max:160'],
            'service_hours.*.rows.*.closed' => ['nullable', 'boolean'],
            'service_hours_note' => ['required', 'array'],
            'service_hours_note.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'service_hours_note.*.value' => ['nullable', 'string', 'max:500'],
            'survey_skm' => ['required', 'numeric', 'min:0', 'max:4'],
            'survey_spak' => ['required', 'numeric', 'min:0', 'max:100'],
            'survey_spkp' => ['required', 'numeric', 'min:0', 'max:100'],
            'survey_respondents' => ['required', 'integer', 'min:0'],
            'survey_period' => ['nullable', 'string', 'max:120'],
            'survey_url' => [
                'nullable',
                'string',
                'max:2048',
                new SafeUrl(allowRelative: false, requireHttps: true),
            ],
            'direktori_putusan_url' => [
                'nullable',
                'string',
                'max:2048',
                new SafeUrl(allowRelative: false, requireHttps: true),
            ],
            'ecourt_url' => [
                'nullable',
                'string',
                'max:2048',
                new SafeUrl(allowRelative: false, requireHttps: true),
            ],
            'marquee_items' => ['required', 'array'],
            'marquee_items.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'marquee_items.*.items' => ['nullable', 'array', 'max:30'],
            'marquee_items.*.items.*' => ['nullable', 'string', 'max:120'],
            'homepage_section_texts' => ['required', 'array'],
            'homepage_section_texts.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'homepage_section_texts.*.rows' => ['nullable', 'array', 'max:12'],
            'homepage_section_texts.*.rows.*.key' => ['required', 'string', 'max:60'],
            'homepage_section_texts.*.rows.*.eyebrow' => ['nullable', 'string', 'max:60'],
            'homepage_section_texts.*.rows.*.title' => ['nullable', 'string', 'max:160'],
            'homepage_section_texts.*.rows.*.subtitle' => ['nullable', 'string', 'max:300'],
            'direktori_putusan_title' => ['required', 'array'],
            'direktori_putusan_title.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'direktori_putusan_title.*.value' => ['nullable', 'string', 'max:160'],
            'direktori_putusan_description' => ['required', 'array'],
            'direktori_putusan_description.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'direktori_putusan_description.*.value' => ['nullable', 'string', 'max:500'],
            'direktori_putusan_cta' => ['required', 'array'],
            'direktori_putusan_cta.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'direktori_putusan_cta.*.value' => ['nullable', 'string', 'max:80'],
            'footer_cta_eyebrow' => ['required', 'array'],
            'footer_cta_eyebrow.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_cta_eyebrow.*.value' => ['nullable', 'string', 'max:60'],
            'footer_cta_title' => ['required', 'array'],
            'footer_cta_title.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_cta_title.*.value' => ['nullable', 'string', 'max:300'],
            'footer_cta_subtitle' => ['required', 'array'],
            'footer_cta_subtitle.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_cta_subtitle.*.value' => ['nullable', 'string', 'max:300'],
            'footer_cta_ecourt' => ['required', 'array'],
            'footer_cta_ecourt.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_cta_ecourt.*.value' => ['nullable', 'string', 'max:80'],
            'footer_cta_complaint' => ['required', 'array'],
            'footer_cta_complaint.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'footer_cta_complaint.*.value' => ['nullable', 'string', 'max:80'],
        ];
    }
}
