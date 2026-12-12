<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContentRevision;
use App\Models\Post;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PostRevisionController extends Controller
{
    /**
     * Daftar revisi terjemahan (terbaru dulu) untuk dialog riwayat.
     */
    public function __invoke(Request $request, Post $post): JsonResponse
    {
        $this->authorize('update', $post);

        $validated = $request->validate([
            'language_id' => ['required', 'integer', 'exists:languages,id'],
        ]);

        $revisions = ContentRevision::query()
            ->with('user:id,name')
            ->where('revisionable_type', $post->getMorphClass())
            ->where('revisionable_id', $post->id)
            ->where('language_id', $validated['language_id'])
            ->latest('id')
            ->limit(25)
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
