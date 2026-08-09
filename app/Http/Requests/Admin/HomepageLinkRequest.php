<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\HomepageLink;
use App\Rules\SafeUrl;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class HomepageLinkRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'group' => ['required', Rule::in(HomepageLink::GROUPS)],
            'translations' => ['required', 'array', 'min:1'],
            'translations.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
            'translations.*.title' => ['required', 'string', 'max:255'],
            'translations.*.description' => ['nullable', 'string', 'max:1000'],
            'translations.*.cta_label' => ['nullable', 'string', 'max:80'],
            'url' => ['required', 'string', 'max:2048', new SafeUrl],
            'icon' => ['nullable', 'string', 'max:64'],
            'badge' => ['nullable', 'string', 'max:40'],
            'accent' => ['nullable', Rule::in(['green', 'gold', 'orange'])],
            'tier' => ['nullable', Rule::in(['primary', 'secondary'])],
            'is_external' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'required' => 'Kolom :attribute wajib diisi.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'group' => 'bagian',
            'translations.*.title' => 'judul',
            'url' => 'tautan',
            'sort_order' => 'urutan',
        ];
    }
}
