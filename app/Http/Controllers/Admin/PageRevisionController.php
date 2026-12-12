<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContentRevision;
use App\Models\Page;
use App\Services\Html\Sanitizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PageRevisionController extends Controller
{
    public function __construct(private readonly Sanitizer $sanitizer) {}

    /**
     * Daftar revisi terjemahan (terbaru dulu) untuk dialog riwayat. Isi
     * disanitasi ulang sesuai mode halaman karena data historis tak
     * dijamin bersih.
     */
    public function __invoke(Request $request, Page $page): JsonResponse
    {
        $this->authorize('update', $page);

        $validated = $request->validate([
            'language_id' => ['required', 'integer', 'exists:languages,id'],
        ]);

        $revisions = ContentRevision::query()
            ->with('user:id,name')
            ->where('revisionable_type', $page->getMorphClass())
            ->where('revisionable_id', $page->id)
            ->where('language_id', $validated['language_id'])
            ->limit(ContentRevision::RETENTION_LIMIT)
            ->latest('id')
            ->get()
            ->map(fn (ContentRevision $revision): array => [
                'id' => $revision->id,
                'title' => $revision->title,
                'body' => $revision->body === null
                    ? null
                    : $this->sanitizer->cleanForPageMode($revision->body, $page->mode),
                'payload' => $revision->payload,
                'author_name' => $revision->user->name ?? 'Sistem',
                'created_at' => $revision->created_at?->toIso8601String(),
            ]);

        return response()->json(['revisions' => $revisions]);
    }
}
