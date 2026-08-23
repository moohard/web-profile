<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Language;
use App\Rules\SafeUrl;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class AwardRequest extends FormRequest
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
                        'description' => $this->input('description'),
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
            'translations.*.description' => ['nullable', 'string'],
            'image_path' => ['nullable', 'string', 'max:2048', $this->safeMediaPath()],
            'year' => ['nullable', 'integer'],
            'link' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }

    private function safeMediaPath(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if ($value === null) {
                return;
            }

            $path = strtolower($value);

            if (! str_starts_with($value, '/') || str_starts_with($value, '//') || str_contains($value, '..') || str_contains($path, 'javascript:') || str_contains($path, 'data:')) {
                $fail('Path gambar harus berupa path relatif yang aman.');
            }
        };
    }
}
