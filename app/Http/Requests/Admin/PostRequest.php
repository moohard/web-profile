<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\PostStatus;
use App\Models\Language;
use App\Models\Post;
use App\Services\Html\Sanitizer;
use Illuminate\Database\Query\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class PostRequest extends FormRequest
{
    public function authorize(): bool
    {
        $post = $this->route('post');

        if ($post instanceof Post) {
            return $this->user()?->can('update', $post) ?? false;
        }

        return $this->user()?->can('create', Post::class) ?? false;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            // Token optimistic locking — wajib cocok saat update, diabaikan
            // saat tambah. Null eksplisit (restore snapshot lama) lolos
            // validasi lalu ditolak assertFresh dengan pesan stale.
            'lock_version' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'type_id' => ['required', 'integer', 'exists:content_types,id'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['integer', 'exists:tags,id'],
            // Tag baru yang diketik di editor (create-on-type) — nama mentah,
            // di-resolve/firstOrCreate ke Tag+TagTranslation oleh PostController.
            // max:20 — cegah satu request mengirim ratusan/ribuan nama sekaligus
            // (taksonomi tags bersifat GLOBAL, dipakai lintas post/author).
            'new_tags' => ['nullable', 'array', 'max:20'],
            'new_tags.*' => ['string', 'max:255'],
            'featured_media_id' => [
                'nullable',
                'integer',
                Rule::exists('media', 'id')->where(
                    fn (Builder $query): Builder => $query->where('mime_type', 'like', 'image/%'),
                ),
            ],
            'translations' => ['required', 'array', 'min:1'],
            'translations.*.language_id' => ['required', 'integer', 'distinct', 'exists:languages,id'],
            'translations.*.title' => ['nullable', 'string', 'max:255'],
            'translations.*.slug' => ['nullable', 'string', 'max:255'],
            'translations.*.body' => ['nullable', 'string'],
            'translations.*.status' => ['required', Rule::in([PostStatus::Draft->value, PostStatus::Published->value])],
            'translations.*.published_at' => ['nullable', 'date'],
            'translations.*.meta_title' => ['nullable', 'string', 'max:60'],
            'translations.*.meta_description' => ['nullable', 'string', 'max:160'],
        ];
    }

    /**
     * @return list<callable>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            /** @var list<array{language_id?: int|string, title?: ?string, body?: ?string, status?: ?string}> $translations */
            $translations = (array) $this->input('translations', []);
            $defaultLanguageId = Language::defaultModel()->id;
            $sanitizer = app(Sanitizer::class);

            $defaultTranslationIndex = collect($translations)->search(
                fn (array $translation): bool => (int) ($translation['language_id'] ?? 0) === $defaultLanguageId,
            );

            if ($defaultTranslationIndex === false) {
                $validator->errors()->add('translations', 'Bahasa default wajib diisi (judul).');

                return;
            }

            if (! filled($translations[$defaultTranslationIndex]['title'] ?? null)) {
                $validator->errors()->add(
                    "translations.{$defaultTranslationIndex}.title",
                    'Judul bahasa default wajib diisi.',
                );
            }

            foreach ($translations as $index => $translation) {
                if (($translation['status'] ?? PostStatus::Draft->value) !== PostStatus::Published->value) {
                    continue;
                }

                if (! filled($translation['title'] ?? null)) {
                    $validator->errors()->add(
                        "translations.{$index}.title",
                        'Judul wajib diisi untuk translation Published.',
                    );
                }

                $body = $translation['body'] ?? null;
                $sanitizedBody = is_string($body) ? $sanitizer->cleanRichText($body) : null;

                if (! $this->hasRichTextContent($sanitizedBody)) {
                    $validator->errors()->add(
                        "translations.{$index}.body",
                        'Konten wajib diisi untuk translation Published.',
                    );
                }
            }
        }];
    }

    private function hasRichTextContent(?string $html): bool
    {
        if ($html === null) {
            return false;
        }

        return excerpt($html) !== '' || preg_match('/<img(?:\s|>)/i', $html) === 1;
    }

    protected function prepareForValidation(): void
    {
        $defaultLanguageId = Language::defaultModel()->id;
        $translations = [];

        foreach ((array) $this->input('translations', []) as $translation) {
            if (! is_array($translation)) {
                continue;
            }

            $translation['status'] ??= PostStatus::Draft->value;

            $isDefault = (int) ($translation['language_id'] ?? 0) === $defaultLanguageId;
            $isEmptyDraft = $translation['status'] === PostStatus::Draft->value
                && ! collect([
                    $translation['title'] ?? null,
                    $translation['slug'] ?? null,
                    $translation['body'] ?? null,
                    $translation['published_at'] ?? null,
                    $translation['meta_title'] ?? null,
                    $translation['meta_description'] ?? null,
                ])->contains(fn (mixed $value): bool => filled($value));

            if (! $isDefault && $isEmptyDraft) {
                continue;
            }

            $translations[] = $translation;
        }

        $this->merge(['translations' => $translations]);
    }
}
