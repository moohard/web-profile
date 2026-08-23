<?php

declare(strict_types=1);

namespace App\Http\Requests\Public;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class TextToSpeechRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'input' => ['required', 'string', 'max:50000'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (! is_string($this->input('input'))) {
            return;
        }

        $normalized = preg_replace('/\s+/u', ' ', trim($this->string('input')->toString()));

        $this->merge(['input' => is_string($normalized) ? $normalized : '']);
    }
}
