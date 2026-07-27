<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\LinkType;
use App\Models\Language;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Rules\SafeUrl;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class MenuItemSyncRequest extends FormRequest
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
            'items' => ['required', 'array'],
            'items.*.id' => ['nullable', 'integer', Rule::exists(MenuItem::class, 'id')],
            'items.*.parent_id' => ['nullable', 'integer', Rule::exists(MenuItem::class, 'id')],
            'items.*.link_type' => ['required', Rule::enum(LinkType::class)],
            'items.*.link_ref' => ['nullable', 'string', 'max:255'],
            'items.*.url' => ['nullable', 'string', 'max:255', new SafeUrl],
            'items.*.sort_order' => ['nullable', 'integer'],
            'items.*.translations' => ['required', 'array', 'min:1'],
            'items.*.translations.*.language_id' => ['required', 'integer', Rule::exists('languages', 'id')],
            // Nullable — sama seperti MenuItemRequest, hanya bahasa default wajib.
            'items.*.translations.*.label' => ['nullable', 'string', 'max:255'],
            'items.*.translations.*.caption' => ['nullable', 'string', 'max:80'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var list<array{translations?: list<array{language_id?: int|string, label?: ?string}>}> $items */
            $items = (array) $this->input('items', []);
            $defaultLanguageId = Language::defaultModel()->id;

            foreach ($items as $index => $item) {
                $translations = (array) ($item['translations'] ?? []);

                $hasDefault = collect($translations)->contains(
                    fn (array $translation): bool => (int) ($translation['language_id'] ?? 0) === $defaultLanguageId
                        && filled($translation['label'] ?? null),
                );

                if (! $hasDefault) {
                    $validator->errors()->add(
                        "items.{$index}.translations",
                        'Label bahasa default wajib diisi.',
                    );
                }
            }
        });
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function items(): array
    {
        $items = $this->validated('items');

        if (! is_array($items)) {
            return [];
        }

        // Buang translation dengan label kosong per item — bahasa non-default opsional.
        return array_values(array_map(function (array $item): array {
            $item['translations'] = array_values(array_filter(
                (array) ($item['translations'] ?? []),
                fn (array $translation): bool => filled($translation['label'] ?? null),
            ));

            return $item;
        }, $items));
    }
}
