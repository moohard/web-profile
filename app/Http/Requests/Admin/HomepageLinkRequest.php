<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\HomepageLink;
use Closure;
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
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'url' => ['required', 'string', 'max:2048', $this->safeLink()],
            'icon' => ['nullable', 'string', 'max:64'],
            'cta_label' => ['nullable', 'string', 'max:80'],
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
            'title' => 'judul',
            'url' => 'tautan',
            'sort_order' => 'urutan',
        ];
    }

    private function safeLink(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || $value === '') {
                return;
            }

            $link = strtolower($value);

            if (str_starts_with($link, 'javascript:') || str_starts_with($link, 'data:')) {
                $fail('Tautan tidak menggunakan skema yang diizinkan.');

                return;
            }

            if (str_starts_with($value, '/') && ! str_starts_with($value, '//')) {
                return;
            }

            if (filter_var($value, FILTER_VALIDATE_URL) !== false) {
                return;
            }

            $fail('Tautan harus berupa path relatif (diawali /) atau URL yang valid.');
        };
    }
}
