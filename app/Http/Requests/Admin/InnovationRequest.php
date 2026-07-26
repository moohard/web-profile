<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Rules\SafeUrl;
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
            'link' => ['nullable', 'string', 'max:2048', new SafeUrl],
            'sort_order' => ['required', 'integer', 'min:0'],
        ];
    }

}
