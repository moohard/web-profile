<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\LinkType;
use App\Models\Language;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Rules\SafeUrl;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class MenuItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        $menu = $this->route('menu');

        return $menu instanceof Menu && ($this->user()?->can('update', $menu) ?? false);
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'parent_id' => ['nullable', 'integer', Rule::exists(MenuItem::class, 'id')],
            'link_type' => ['required', Rule::enum(LinkType::class)],
            'link_ref' => ['nullable', 'string', 'max:255'],
            'url' => ['nullable', 'string', 'max:255', new SafeUrl],
            'sort_order' => ['nullable', 'integer'],
            'translations' => ['required', 'array', 'min:1'],
            'translations.*.language_id' => ['required', 'integer', Rule::exists('languages', 'id')],
            // Nullable — hanya bahasa default yang wajib diisi (lihat withValidator()).
            // Bahasa lain opsional, selaras dengan PageRequest/PostRequest.
            'translations.*.label' => ['nullable', 'string', 'max:255'],
            'translations.*.caption' => ['nullable', 'string', 'max:80'],
        ];
    }

    /**
     * Pastikan minimal label bahasa default terisi, dan link_ref (bila diisi)
     * benar-benar menunjuk record yang ada — mencegah menu item dengan
     * target mati (broken link) sejak awal dibuat.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var list<array{language_id?: int|string, label?: ?string}> $translations */
            $translations = (array) $this->input('translations', []);
            $defaultLanguageId = Language::defaultModel()->id;

            $hasDefault = collect($translations)->contains(
                fn (array $translation): bool => (int) ($translation['language_id'] ?? 0) === $defaultLanguageId
                    && filled($translation['label'] ?? null),
            );

            if (! $hasDefault) {
                $validator->errors()->add('translations', 'Label bahasa default wajib diisi.');
            }

            $linkType = $this->input('link_type');
            $linkRef = $this->input('link_ref');

            if ($linkRef === null || $linkRef === '') {
                return;
            }

            $table = match ($linkType) {
                LinkType::Page->value => 'pages',
                LinkType::ContentSingle->value => 'posts',
                LinkType::ContentArchive->value => 'content_types',
                default => null,
            };

            if ($table !== null && ! DB::table($table)->where('id', $linkRef)->exists()) {
                $validator->errors()->add('link_ref', 'Target yang dipilih tidak ditemukan.');
            }
        });
    }

    /** @return array<string, mixed> */
    public function itemData(): array
    {
        $data = $this->validated();

        return [
            'parent_id' => isset($data['parent_id']) ? (int) $data['parent_id'] : null,
            'link_type' => $data['link_type'],
            'link_ref' => $data['link_ref'] ?? null,
            'url' => $data['url'] ?? null,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            // Buang translation dengan label kosong — bahasa non-default opsional.
            'translations' => array_values(array_filter(
                $data['translations'],
                fn (array $translation): bool => filled($translation['label'] ?? null),
            )),
        ];
    }
}
