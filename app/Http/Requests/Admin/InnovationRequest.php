<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

class InnovationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'icon' => ['required', 'string', 'max:255'],
            'link' => ['nullable', 'string', 'max:2048', $this->safeLink()],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }

    private function safeLink(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if ($value === null) {
                return;
            }

            $link = strtolower($value);

            if (str_starts_with($link, 'javascript:') || str_starts_with($link, 'data:') || (! str_starts_with($value, '/') && filter_var($value, FILTER_VALIDATE_URL) === false)) {
                $fail('Tautan harus berupa path relatif atau URL yang valid.');
            }
        };
    }
}
