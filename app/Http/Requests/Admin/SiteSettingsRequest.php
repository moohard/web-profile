<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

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
            'maps_embed' => ['nullable', 'string', 'max:10000'],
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
            'hero_heading' => ['nullable', 'string', 'max:160'],
            'hero_subheading' => ['nullable', 'string', 'max:500'],
            'hero_cta_text' => ['nullable', 'string', 'max:80', 'required_with:hero_cta_link'],
            'hero_cta_link' => [
                'nullable',
                'string',
                'max:2048',
                'required_with:hero_cta_text',
                new SafeUrl(requireHttps: true),
            ],
            'stats_perkara_masuk' => ['required', 'integer', 'min:0'],
            'stats_perkara_putus' => ['required', 'integer', 'min:0'],
            'stats_sidang_hari_ini' => ['required', 'integer', 'min:0'],
            'stats_kunjungan' => ['required', 'integer', 'min:0'],
            'retention_contact_months' => ['required', 'integer', 'min:0', 'max:120'],
            'retention_rating_months' => ['required', 'integer', 'min:0', 'max:120'],
            'announcement_ticker' => ['nullable', 'string', 'max:1000'],
            'service_hours' => ['nullable', 'array', 'max:14'],
            'service_hours.*.label' => ['required_with:service_hours', 'string', 'max:80'],
            'service_hours.*.hours' => ['required_with:service_hours', 'string', 'max:80'],
            'service_hours.*.note' => ['nullable', 'string', 'max:160'],
            'service_hours_note' => ['nullable', 'string', 'max:500'],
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
            'marquee_items' => ['nullable', 'array', 'max:30'],
            'marquee_items.*' => ['nullable', 'string', 'max:120'],
            'homepage_section_texts' => ['nullable', 'array', 'max:12'],
            'homepage_section_texts.*.key' => ['required', 'string', 'max:60'],
            'homepage_section_texts.*.eyebrow' => ['nullable', 'string', 'max:60'],
            'homepage_section_texts.*.title' => ['nullable', 'string', 'max:160'],
            'homepage_section_texts.*.subtitle' => ['nullable', 'string', 'max:300'],
        ];
    }
}
