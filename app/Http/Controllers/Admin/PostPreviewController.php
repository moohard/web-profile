<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\PreviewPostRequest;
use App\Services\Html\Sanitizer;
use Illuminate\Http\JsonResponse;

class PostPreviewController extends Controller
{
    public function __construct(private readonly Sanitizer $sanitizer) {}

    public function __invoke(PreviewPostRequest $request): JsonResponse
    {
        $data = $request->validated();

        return response()->json([
            'preview' => [
                'title' => $data['title'],
                'body' => $this->sanitizer->cleanRichText((string) ($data['body'] ?? '')),
            ],
        ]);
    }
}
