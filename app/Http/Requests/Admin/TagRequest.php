<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Language;
use App\Models\Tag;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class TagRequest extends FormRequest
{
    public function authorize(): bool
    {
        $tag = $this->route('tag');

        if ($tag instanceof Tag) {
            return $this->user()?->can('update', $tag) ?? false;
        }

        return $this->user()?->can('create', Tag::class) ?? false;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'slug' => ['nullable', 'string', 'max:255'],
            'translations' => ['required', 'array', 'min:1'],
            'translations.*.language_id' => ['required', 'integer', 'exists:languages,id'],
            // Nullable — hanya bahasa default wajib (lihat after()).
            'translations.*.name' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return list<callable>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            /** @var list<array{language_id?: int|string, name?: ?string}> $translations */
            $translations = (array) $this->input('translations', []);
            $defaultLanguageId = Language::defaultModel()->id;

            $hasDefault = collect($translations)->contains(
                fn (array $translation): bool => (int) ($translation['language_id'] ?? 0) === $defaultLanguageId
                    && filled($translation['name'] ?? null),
            );

            if (! $hasDefault) {
                $validator->errors()->add('translations', 'Nama bahasa default wajib diisi.');
            }
        }];
    }
}
