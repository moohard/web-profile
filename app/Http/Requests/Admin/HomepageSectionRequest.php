<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Rules\SafeUrl;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class HomepageSectionRequest extends FormRequest
{
    /** @var list<string> */
    public const SUPPORTED_SECTIONS = [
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

    public function authorize(): bool
    {
        return $this->user()?->can('admin.access-appearance') ?? false;
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $section = (string) $this->route('section');

        $headingRules = [
            'section_heading' => ['nullable', 'array'],
            'section_heading.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'section_heading.*.eyebrow' => ['nullable', 'string', 'max:60'],
            'section_heading.*.title' => ['nullable', 'string', 'max:160'],
            'section_heading.*.subtitle' => ['nullable', 'string', 'max:300'],
        ];

        return match ($section) {
            'hero' => [
                'hero_enabled' => ['required', 'boolean'],
                'hero_media_type' => ['required_if:hero_enabled,true', 'in:image,video'],
                'hero_media_path' => [
                    'nullable',
                    'string',
                    'max:2048',
                    function (string $attribute, mixed $value, Closure $fail): void {
                        if ($value === null || ! is_string($value) || $value === '') {
                            return;
                        }

                        $lower = strtolower($value);

                        if (
                            ! str_starts_with($value, '/')
                            || str_starts_with($value, '//')
                            || str_contains($value, '..')
                            || str_contains($lower, 'javascript:')
                            || str_contains($lower, 'data:')
                        ) {
                            $fail('Path media hero harus berupa path internal yang aman (diawali /).');
                        }
                    },
                ],
                'hero_cta_link' => ['nullable', 'string', 'max:2048', new SafeUrl(requireHttps: true)],
                'hero_heading' => ['nullable', 'array'],
                'hero_heading.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'hero_heading.*.value' => ['nullable', 'string', 'max:160'],
                'hero_subheading' => ['nullable', 'array'],
                'hero_subheading.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'hero_subheading.*.value' => ['nullable', 'string', 'max:500'],
                'hero_cta_text' => ['nullable', 'array'],
                'hero_cta_text.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'hero_cta_text.*.value' => ['nullable', 'string', 'max:80'],
            ],
            'ticker_marquee' => [
                'announcement_ticker' => ['nullable', 'array'],
                'announcement_ticker.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'announcement_ticker.*.value' => ['nullable', 'string', 'max:1000'],
                'marquee_items' => ['nullable', 'array'],
                'marquee_items.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'marquee_items.*.items' => ['nullable', 'array', 'max:30'],
                'marquee_items.*.items.*' => ['nullable', 'string', 'max:120'],
            ],
            'stats' => array_merge($headingRules, [
                'stats_perkara_masuk' => ['required', 'integer', 'min:0'],
                'stats_perkara_putus' => ['required', 'integer', 'min:0'],
                'stats_sidang_hari_ini' => ['required', 'integer', 'min:0'],
                'stats_kunjungan' => ['required', 'integer', 'min:0'],
            ]),
            'hours_agenda' => array_merge($headingRules, [
                'service_hours' => ['nullable', 'array'],
                'service_hours.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'service_hours.*.rows' => ['nullable', 'array', 'max:14'],
                'service_hours.*.rows.*.label' => ['required_with:service_hours.*.rows', 'string', 'max:80'],
                'service_hours.*.rows.*.hours' => ['required_with:service_hours.*.rows', 'string', 'max:80'],
                'service_hours.*.rows.*.note' => ['nullable', 'string', 'max:160'],
                'service_hours.*.rows.*.closed' => ['nullable', 'boolean'],
                'service_hours_note' => ['nullable', 'array'],
                'service_hours_note.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'service_hours_note.*.value' => ['nullable', 'string', 'max:500'],
            ]),
            'cta_putusan' => [
                'direktori_putusan_url' => [
                    'nullable',
                    'string',
                    'max:2048',
                    new SafeUrl(allowRelative: false, requireHttps: true),
                ],
                'direktori_putusan_title' => ['nullable', 'array'],
                'direktori_putusan_title.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'direktori_putusan_title.*.value' => ['nullable', 'string', 'max:160'],
                'direktori_putusan_description' => ['nullable', 'array'],
                'direktori_putusan_description.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'direktori_putusan_description.*.value' => ['nullable', 'string', 'max:500'],
                'direktori_putusan_cta' => ['nullable', 'array'],
                'direktori_putusan_cta.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'direktori_putusan_cta.*.value' => ['nullable', 'string', 'max:80'],
            ],
            'survey' => array_merge($headingRules, [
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
            ]),
            'quick_access', 'innovations', 'news', 'live_info', 'documents', 'integrity', 'awards' => $headingRules,
            default => abort(404),
        };
    }
}
