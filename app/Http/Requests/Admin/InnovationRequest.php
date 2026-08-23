<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Language;
use App\Rules\SafeUrl;
use Illuminate\Foundation\Http\FormRequest;

class InnovationRequest extends FormRequest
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
            'icon' => ['required', 'string', 'max:64'],
            'link' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }
}
