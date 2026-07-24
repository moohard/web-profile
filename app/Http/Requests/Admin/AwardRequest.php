<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

class AwardRequest extends FormRequest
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
            'description' => ['nullable', 'string'],
            'image_path' => ['nullable', 'string', 'max:2048', $this->safeMediaPath()],
            'year' => ['nullable', 'integer'],
            'link' => ['nullable', 'string', 'max:2048', $this->safeLink()],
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
