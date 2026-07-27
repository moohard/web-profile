<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Tags\FindOrCreateTag;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\QuickStoreTagRequest;
use App\Http\Requests\Admin\TagRequest;
use App\Models\Language;
use App\Models\Tag;
use App\Models\TagTranslation;
use App\Support\ContentSlug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class TagController extends Controller
{
    /**
     * Daftar tag (dikelola inline — tanpa halaman create/edit terpisah).
     */
    public function index(): Response
    {
        $this->authorize('viewAny', Tag::class);

        $tags = Tag::query()
            ->with('translations')
            ->orderBy('slug')
            ->get()
            ->map(fn (Tag $tag): array => [
                'id' => $tag->id,
                'slug' => $tag->slug,
                'translations' => $tag->translations
                    ->map(fn (TagTranslation $t): array => [
                        'language_id' => $t->language_id,
                        'name' => $t->name,
                    ])
                    ->all(),
            ]);

        return Inertia::render('admin/tags/index', [
            'tags' => $tags,
            'languages' => Language::active()
                ->get(['id', 'code', 'name'])
                ->map(fn (Language $lang): array => [
                    'id' => $lang->id,
                    'code' => $lang->code,
                    'name' => $lang->name,
                ])
                ->all(),
        ]);
    }

    /**
     * Simpan tag baru + translation per bahasa.
     */
    public function store(TagRequest $request): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data): void {
            $translations = $this->filledTranslations($data['translations']);
            $slugSource = $data['slug'] ?? $translations[0]['name'];

            $tag = Tag::create([
                'slug' => ContentSlug::unique(Tag::class, $slugSource),
            ]);

            $this->syncTranslations($tag, $translations);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tag berhasil dibuat.']);

        return back();
    }

    public function quickStore(
        QuickStoreTagRequest $request,
        FindOrCreateTag $findOrCreateTag,
    ): JsonResponse {
        $data = $request->validated();
        $result = $findOrCreateTag((int) $data['language_id'], $data['name']);
        $tag = $result['tag'];
        $name = $tag->translations()
            ->where('language_id', (int) $data['language_id'])
            ->value('name') ?? $data['name'];

        return response()->json([
            'id' => $tag->id,
            'name' => $name,
            'created' => $result['created'],
        ], $result['created'] ? 201 : 200);
    }

    /**
     * Perbarui tag + translation per bahasa.
     */
    public function update(TagRequest $request, Tag $tag): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $tag): void {
            $translations = $this->filledTranslations($data['translations']);
            $slugSource = $data['slug'] ?? $translations[0]['name'];

            $tag->update([
                'slug' => ContentSlug::unique(Tag::class, $slugSource, $tag->id),
            ]);

            $this->syncTranslations($tag, $translations);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tag berhasil diperbarui.']);

        return back();
    }

    /**
     * Hapus tag — ditolak bila masih terhubung ke post.
     */
    public function destroy(Tag $tag): RedirectResponse
    {
        $this->authorize('delete', $tag);

        // withTrashed(): post yang sudah di-soft-delete pun MENGUNCI penghapusan
        // (sampai di-forceDelete) — demi menjaga garansi restore post tersebut.
        if ($tag->posts()->withTrashed()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Tag tidak bisa dihapus karena masih terhubung ke post.']);

            return back();
        }

        $tag->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tag berhasil dihapus.']);

        return back();
    }

    /**
     * Buang translation dengan name kosong — bahasa non-default opsional.
     *
     * @param  list<array{language_id: int|string, name: ?string}>  $translations
     * @return list<array{language_id: int, name: string}>
     */
    private function filledTranslations(array $translations): array
    {
        return array_values(array_map(
            fn (array $translation): array => [
                'language_id' => (int) $translation['language_id'],
                'name' => (string) $translation['name'],
            ],
            array_filter(
                $translations,
                fn (array $translation): bool => filled($translation['name'] ?? null),
            ),
        ));
    }

    /**
     * Upsert translation per bahasa untuk tag.
     *
     * @param  list<array{language_id: int, name: string}>  $translations
     */
    private function syncTranslations(Tag $tag, array $translations): void
    {
        foreach ($translations as $translation) {
            $tag->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                ['name' => $translation['name']],
            );
        }
    }
}
