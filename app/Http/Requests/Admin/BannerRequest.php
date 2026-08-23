<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Language;
use App\Rules\SafeUrl;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class BannerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (! $this->has('translations') && $this->has('title')) {
            $defaultLangId = Language::idFor('id') ?? 1;
            $this->merge([
                'translations' => [
                    [
                        'language_id' => $defaultLangId,
                        'title' => (string) $this->input('title'),
                        'subtitle' => $this->input('subtitle'),
                        'eyebrow' => $this->input('eyebrow'),
                        'cta_text' => $this->input('cta_text'),
                        'secondary_cta_text' => $this->input('secondary_cta_text'),
                    ],
                ],
            ]);
        }
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'translations' => ['required', 'array', 'min:1'],
            'translations.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'translations.*.title' => ['required', 'string', 'max:255'],
            'translations.*.subtitle' => ['nullable', 'string', 'max:1000'],
            'translations.*.eyebrow' => ['nullable', 'string', 'max:100'],
            'translations.*.cta_text' => ['nullable', 'string', 'max:100'],
            'translations.*.secondary_cta_text' => ['nullable', 'string', 'max:100'],
            'image_path' => ['nullable', 'string', 'max:2048', $this->safeMediaPath()],
            'video_path' => ['nullable', 'string', 'max:2048', $this->safeMediaPath()],
            'media_type' => ['required', 'string', 'in:image,video'],
            'cta_link' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'secondary_cta_link' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'is_active' => ['required', 'boolean'],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }

    private function safeMediaPath(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if ($value === null) {
                return;
            }

            $path = strtolower((string) $value);

            if (! str_starts_with((string) $value, '/') || str_starts_with((string) $value, '//') || str_contains((string) $value, '..') || str_contains($path, 'javascript:') || str_contains($path, 'data:')) {
                $fail('Path media harus berupa path relatif yang aman.');
            }
        };
    }
}
