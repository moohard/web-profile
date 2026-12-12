<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContentRevision;
use App\Models\Page;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PageRevisionController extends Controller
{
    /**
     * Daftar revisi terjemahan (terbaru dulu) untuk dialog riwayat.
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
            ->limit(25)
            ->latest('id')
            ->get()
            ->map(fn (ContentRevision $revision): array => [
                'id' => $revision->id,
                'title' => $revision->title,
                'body' => $revision->body,
                'author_name' => $revision->user?->name ?? '-',
                'created_at' => $revision->created_at?->toIso8601String(),
            ]);

        return response()->json(['revisions' => $revisions]);
    }
}
