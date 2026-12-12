<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\Post;
use Illuminate\Foundation\Http\FormRequest;

class PreviewPostRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        // Pratinjau dipakai di halaman tambah (create) maupun ubah (update).
        return $user !== null
            && ($user->can('create', Post::class) || $user->can('posts.update'));
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'body' => ['nullable', 'string'],
        ];
    }
}
