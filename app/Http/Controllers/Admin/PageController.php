<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Pages\PermanentlyDeletePage;
use App\Enums\PageMode;
use App\Exceptions\StaleRecordException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\PageRequest;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\User;
use App\Services\Html\Sanitizer;
use App\Services\Media\InlineMediaDuplicator;
use App\Services\Media\MediaReferenceGuard;
use App\Support\ContentSlug;
use App\Support\LocaleUrl;
use App\Support\OptimisticLock;
use App\Support\Pages\PageTemplateRegistry;
use App\Support\PublicLayoutProps;
use App\Support\SqlLike;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    public function __construct(private readonly Sanitizer $sanitizer) {}

    /**
     * Daftar halaman — filter status opsional.
     */
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Page::class);

        $currentLanguageId = Language::current()->id;
        $languages = Language::active()->get(['id', 'code', 'name']);
        $statusFilter = $request->string('status')->value() ?: null;
        $searchFilter = trim($request->string('search')->value()) ?: null;
        $translationFilter = $request->string('translation')->value() ?: null;
        $activeLanguageIds = $languages->pluck('id')->all();
        $canUseCodeMode = Gate::allows('use-page-code-mode');

        $pages = Page::query()
            ->with('translations')
            ->when(
                $statusFilter !== null,
                fn ($query) => $query->whereHas(
                    'translations',
                    fn ($q) => $q->where('language_id', $currentLanguageId)->where('status', $statusFilter),
                ),
            )
            ->when(
                $searchFilter !== null,
                fn ($query) => $query->whereHas(
                    'translations',
                    fn ($q) => $q->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [SqlLike::contains($searchFilter)]),
                ),
            )
            ->when(
                $translationFilter === 'incomplete' && count($activeLanguageIds) > 1,
                fn ($query) => $query->whereHas(
                    'translations',
                    fn ($q) => $q->whereIn('language_id', $activeLanguageIds),
                    '<',
                    count($activeLanguageIds),
                ),
            )
            ->latest('updated_at')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Page $page): array => $this->toSummary($page, $currentLanguageId, $languages, $canUseCodeMode));

        return Inertia::render('admin/pages/index', [
            'pages' => $pages,
            'languages' => $languages
                ->map(fn (Language $lang): array => [
                    'id' => $lang->id,
                    'code' => $lang->code,
                    'name' => $lang->name,
                ])
                ->values()
                ->all(),
            'filters' => [
                'status' => $statusFilter,
                'search' => $searchFilter,
                'translation' => $translationFilter,
            ],
        ]);
    }

    public function trash(Request $request): Response
    {
        $this->authorize('viewTrash', Page::class);

        $user = $request->user();
        $currentLanguageId = Language::current()->id;
        $pages = Page::onlyTrashed()
            ->with('translations')
            ->latest('deleted_at')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Page $page): array => $this->toTrashSummary($page, $currentLanguageId, $user));

        return Inertia::render('admin/pages/trash', [
            'pages' => $pages,
        ]);
    }

    /**
     * Form pembuatan halaman baru.
     */
    public function create(): Response
    {
        $this->authorize('create', Page::class);

        return Inertia::render('admin/pages/form', [
            'page' => null,
            'languages' => $this->languageOptions(),
            'canUseCodeMode' => Gate::allows('use-page-code-mode'),
            'templateOptions' => PageTemplateRegistry::options(),
        ]);
    }

    /**
     * Simpan halaman baru + translation per bahasa yang diisi.
     */
    public function store(PageRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $page = Page::create([
                'mode' => $data['mode'],
                'template_key' => $data['template_key'],
                'hero_enabled' => $data['hero_enabled'],
                'hero_image' => $data['hero_image'] ?? null,
                'sidebar_enabled' => $data['sidebar_enabled'],
            ]);

            $this->syncTranslations($page, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote([
                'hero_image' => $data['hero_image'] ?? null,
                'translations' => $page->translations()->get(['content', 'hero_cta_link'])->map(
                    static fn (PageTranslation $tr): array => [
                        'content' => $tr->content,
                        'hero_cta_link' => $tr->hero_cta_link,
                    ],
                )->all(),
            ]);
        });
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman berhasil dibuat.']);

        return redirect()->route('admin.pages.index');
    }

    /**
     * Form perubahan halaman. Halaman Code existing hanya boleh dibuka
     * pengguna berhak `use-page-code-mode` (PagePolicy::update menegakkan
     * hal yang sama; pemeriksaan eksplisit di sini menjaga maksudnya tetap
     * terbaca di titik masuk GET edit) — akses langsung ke URL edit oleh
     * WebsiteManager/Editor tanpa hak tersebut ditolak 403 dan editor Code
     * tidak pernah dirender untuk mereka.
     */
    public function edit(Page $page): Response
    {
        $this->authorize('update', $page);

        if ($page->mode === PageMode::Code) {
            abort_unless(Gate::allows('use-page-code-mode'), 403);
        }

        $page->load('translations');

        return Inertia::render('admin/pages/form', [
            'page' => $this->toFormArray($page),
            'languages' => $this->languageOptions(),
            'canUseCodeMode' => Gate::allows('use-page-code-mode'),
            'templateOptions' => PageTemplateRegistry::options(),
        ]);
    }

    /**
     * Perbarui halaman: upsert translations, ganti hero image/mode/template.
     */
    public function update(PageRequest $request, Page $page, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        try {
            DB::transaction(function () use ($data, $page, $mediaReferenceGuard): void {
                $fresh = Page::query()->whereKey($page)->lockForUpdate()->firstOrFail();
                OptimisticLock::assertFresh($fresh, $data['lock_version'] ?? null);

                $page->update([
                    'mode' => $data['mode'],
                    'template_key' => $data['template_key'],
                    'hero_enabled' => $data['hero_enabled'],
                    'hero_image' => $data['hero_image'] ?? null,
                    'sidebar_enabled' => $data['sidebar_enabled'],
                ]);

                $this->syncTranslations($page, $data['translations']);
                $mediaReferenceGuard->lockValidateAndPromote([
                    'hero_image' => $data['hero_image'] ?? null,
                    'translations' => $page->translations()->get(['content', 'hero_cta_link'])->map(
                        static fn (PageTranslation $tr): array => [
                            'content' => $tr->content,
                            'hero_cta_link' => $tr->hero_cta_link,
                        ],
                    )->all(),
                ]);
                $fresh->increment('lock_version');
            });
        } catch (StaleRecordException $e) {
            return OptimisticLock::rejectedUpdateRedirect($e, $data);
        }
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman berhasil diperbarui.']);

        return redirect()->route('admin.pages.index');
    }

    /**
     * Hapus halaman.
     */
    public function destroy(Page $page): RedirectResponse
    {
        $this->authorize('delete', $page);

        $page->delete();
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman berhasil dihapus.']);

        return redirect()->route('admin.pages.index');
    }

    public function restore(Page $page): RedirectResponse
    {
        abort_unless($page->trashed(), 404);
        $this->authorize('restore', $page);

        $page->restore();
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman berhasil dipulihkan.']);

        return redirect()->route('admin.pages.trash');
    }

    public function forceDelete(Page $page, PermanentlyDeletePage $permanentlyDelete): RedirectResponse
    {
        abort_unless($page->trashed(), 404);
        $this->authorize('forceDelete', $page);

        $permanentlyDelete($page);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman dihapus permanen.']);

        return redirect()->route('admin.pages.trash');
    }

    /**
     * Gandakan halaman sebagai draf baru. Media terikat yang dirujuk
     * content (gambar inline legacy), URL hero legacy, maupun tautan CTA
     * ikut disalin dan URL-nya ditulis ulang ke berkas salinan — termasuk
     * media koleksi `hero_image` yang sebelumnya tidak ikut tersalin —
     * sehingga salinan tetap utuh walau halaman asal dihapus permanen
     * beserta berkasnya. Bila penyalinan media gagal, seluruh transaksi
     * dibatalkan agar tidak ada salinan setengah jadi yang masih menunjuk
     * berkas asal.
     */
    public function duplicate(Page $page, InlineMediaDuplicator $inlineMediaDuplicator): RedirectResponse
    {
        $this->authorize('create', Page::class);
        $this->authorize('update', $page);

        if ($page->mode === PageMode::Code) {
            abort_unless(Gate::allows('use-page-code-mode'), 403);
        }

        $page->load('translations');

        try {
            $copy = DB::transaction(function () use ($page, $inlineMediaDuplicator): Page {
                $cloned = Page::query()->create([
                    'mode' => $page->mode,
                    'template_key' => $page->template_key,
                    'hero_enabled' => $page->hero_enabled,
                    'hero_image' => $page->hero_image,
                    'sidebar_enabled' => $page->sidebar_enabled,
                ]);

                $documents = ['hero_image' => $page->hero_image];

                foreach ($page->translations as $tr) {
                    $documents["content:{$tr->id}"] = $this->translationHtml($tr);
                    $documents["hero_cta_link:{$tr->id}"] = $tr->hero_cta_link;
                }

                $rewritten = $inlineMediaDuplicator->copyBoundMediaAndRewrite(
                    $page,
                    $cloned,
                    $documents,
                    ['hero_image'],
                );

                if (($rewritten['hero_image'] ?? null) !== $page->hero_image) {
                    $cloned->update(['hero_image' => $rewritten['hero_image']]);
                }

                foreach ($page->translations as $tr) {
                    $newTitle = trim($tr->title) !== '' ? "{$tr->title} (Salinan)" : "Halaman #{$cloned->id} (Salinan)";
                    $newSlug = ContentSlug::unique(
                        PageTranslation::class,
                        $newTitle,
                        null,
                        'slug',
                        ['language_id' => $tr->language_id],
                    );

                    $cloned->translations()->create([
                        'language_id' => $tr->language_id,
                        'title' => $newTitle,
                        'slug' => $newSlug,
                        'content' => $this->rewrittenContent($tr, $rewritten["content:{$tr->id}"] ?? null),
                        'hero_heading' => $tr->hero_heading,
                        'hero_subheading' => $tr->hero_subheading,
                        'hero_cta_text' => $tr->hero_cta_text,
                        'hero_cta_link' => $rewritten["hero_cta_link:{$tr->id}"] ?? $tr->hero_cta_link,
                        'status' => 'Draft',
                        'meta_title' => $tr->meta_title,
                        'meta_description' => $tr->meta_description,
                    ]);
                }

                return $cloned;
            });
        } catch (ValidationException $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => $e->validator->errors()->first('duplicate')
                    ?: 'Duplikasi dibatalkan karena berkas media gagal disalin.',
            ]);

            return back()->withErrors($e->errors());
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Halaman berhasil diduplikat sebagai draf.']);

        return redirect()->route('admin.pages.edit', $copy->id);
    }

    /**
     * HTML mentah translation halaman (content tersimpan sebagai JSON
     * `['html' => ...]`).
     */
    private function translationHtml(PageTranslation $translation): ?string
    {
        $content = $translation->content;

        return is_array($content) && isset($content['html']) && is_string($content['html'])
            ? $content['html']
            : null;
    }

    /**
     * Content salinan dengan HTML yang sudah ditulis ulang; kunci lain di
     * JSON content dipertahankan persis seperti asal.
     *
     * @return array<string, mixed>|null
     */
    private function rewrittenContent(PageTranslation $translation, ?string $rewrittenHtml): ?array
    {
        $content = $translation->content;

        if ($rewrittenHtml === null) {
            return $content;
        }

        $content = is_array($content) ? $content : [];
        $content['html'] = $rewrittenHtml;

        return $content;
    }

    /**
     * Aksi massal halaman dengan pemeriksaan otorisasi per baris.
     */
    public function bulk(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'string', 'in:trash'],
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer'],
        ]);

        $ids = array_values(array_unique(array_map('intval', $validated['ids'])));
        $targets = Page::query()->whereIn('id', $ids)->get();

        foreach ($targets as $target) {
            $this->authorize('delete', $target);
        }

        DB::transaction(function () use ($targets): void {
            foreach ($targets as $target) {
                $target->delete();
            }
        });

        PublicLayoutProps::flushCache();
        Inertia::flash('toast', [
            'type' => 'success',
            'message' => count($targets).' halaman dipindahkan ke sampah.',
        ]);

        return back();
    }

    /**
     * Upsert translation per bahasa untuk halaman — hanya menambah/mengubah,
     * tidak menghapus translation bahasa yang tak disertakan di request.
     * Slug dijaga unik per bahasa (constraint DB: unique(language_id, slug)).
     *
     * @param  list<array{language_id: int, title: string, slug?: ?string, content?: ?string, hero_heading?: ?string, hero_subheading?: ?string, hero_cta_text?: ?string, hero_cta_link?: ?string, status: string, meta_title?: ?string, meta_description?: ?string}>  $translations
     */
    private function syncTranslations(Page $page, array $translations): void
    {
        foreach ($translations as $translation) {
            $languageId = (int) $translation['language_id'];

            $existing = PageTranslation::query()
                ->where('page_id', $page->id)
                ->where('language_id', $languageId)
                ->first();

            $slugSource = $translation['slug'] ?? $translation['title'];
            $slug = ContentSlug::unique(
                PageTranslation::class,
                $slugSource,
                $existing?->id,
                'slug',
                ['language_id' => $languageId],
            );

            $content = $translation['content'] ?? '';

            $page->translations()->updateOrCreate(
                ['language_id' => $languageId],
                [
                    'title' => $translation['title'],
                    'slug' => $slug,
                    'content' => ['html' => $this->sanitizer->cleanForPageMode($content, $page->mode)],
                    'hero_heading' => $translation['hero_heading'] ?? null,
                    'hero_subheading' => $translation['hero_subheading'] ?? null,
                    'hero_cta_text' => $translation['hero_cta_text'] ?? null,
                    'hero_cta_link' => $translation['hero_cta_link'] ?? null,
                    'status' => $translation['status'],
                    'meta_title' => $translation['meta_title'] ?? null,
                    'meta_description' => $translation['meta_description'] ?? null,
                ],
            );
        }
    }

    /**
     * @param  Collection<int, Language>  $languages
     * @return array{id: int, title: string, mode: string, template_key: string, status: ?string, statuses: array<int, array{code: string, name: string, status: ?string}>, updated_at: string, editUrl: string, publicUrl: ?string, canEdit: bool, canDuplicate: bool}
     */
    private function toSummary(Page $page, int $currentLanguageId, Collection $languages, bool $canUseCodeMode = false): array
    {
        $translation = $page->translations->firstWhere('language_id', $currentLanguageId)
            ?? $page->translations->first();

        $liveTranslation = $page->translations->first(
            fn (PageTranslation $tr): bool => $tr->language_id === $currentLanguageId && $tr->status === 'Published',
        ) ?? $page->translations->first(
            fn (PageTranslation $tr): bool => $tr->status === 'Published',
        );

        $publicUrl = null;

        if ($liveTranslation !== null && $liveTranslation->slug !== '') {
            $matchedLanguage = $languages->firstWhere('id', $liveTranslation->language_id);
            $langCode = $matchedLanguage !== null ? $matchedLanguage->code : app()->getLocale();
            $publicUrl = LocaleUrl::for($langCode, '/'.$liveTranslation->slug);
        }

        $allowedForMode = $page->mode !== PageMode::Code || $canUseCodeMode;

        return [
            'id' => $page->id,
            'title' => $translation !== null && $translation->title !== '' ? $translation->title : '(tanpa judul)',
            'mode' => $page->mode->value,
            'template_key' => $page->template_key,
            'status' => $translation?->status,
            'statuses' => $languages
                ->map(function (Language $lang) use ($page): array {
                    $tr = $page->translations->firstWhere('language_id', $lang->id);

                    return [
                        'code' => $lang->code,
                        'name' => $lang->name,
                        'status' => $tr?->status,
                    ];
                })
                ->values()
                ->all(),
            'updated_at' => $page->updated_at?->toIso8601String() ?? '',
            'editUrl' => route('admin.pages.edit', $page->id),
            'publicUrl' => $publicUrl,
            'canEdit' => $allowedForMode,
            'canDuplicate' => $allowedForMode,
        ];
    }

    /**
     * @return array{id: int, title: string, mode: string, deleted_at: string, canRestore: bool, canForceDelete: bool}
     */
    private function toTrashSummary(Page $page, int $currentLanguageId, ?User $user): array
    {
        $translation = $page->translations->firstWhere('language_id', $currentLanguageId)
            ?? $page->translations->first();

        return [
            'id' => $page->id,
            'title' => $translation !== null ? $translation->title : '(tanpa judul)',
            'mode' => $page->mode->value,
            'deleted_at' => $page->deleted_at?->toIso8601String() ?? '',
            'canRestore' => $user?->can('restore', $page) ?? false,
            'canForceDelete' => $user?->can('forceDelete', $page) ?? false,
        ];
    }

    /**
     * @return array{id: int, updated_at: ?string, lock_version: int, mode: string, template_key: string, hero_enabled: bool, hero_image: ?string, sidebar_enabled: bool, translations: array<string, array{language_id: int, title: string, slug: string, content: string, hero_heading: ?string, hero_subheading: ?string, hero_cta_text: ?string, hero_cta_link: ?string, status: string, meta_title: ?string, meta_description: ?string}>}
     */
    private function toFormArray(Page $page): array
    {
        $languagesByCode = Language::active()->get(['id', 'code'])->keyBy('id');

        return [
            'id' => $page->id,
            'updated_at' => $page->updated_at?->toIso8601String(),
            'lock_version' => $page->lock_version,
            'mode' => $page->mode->value,
            'template_key' => $page->template_key,
            'hero_enabled' => $page->hero_enabled,
            'hero_image' => $page->hero_image,
            'sidebar_enabled' => $page->sidebar_enabled,
            'translations' => $page->translations
                ->mapWithKeys(function (PageTranslation $t) use ($languagesByCode): array {
                    $language = $languagesByCode->get($t->language_id);
                    $code = $language !== null ? $language->code : (string) $t->language_id;

                    $content = $t->content;
                    $html = is_array($content) && isset($content['html']) && is_string($content['html'])
                        ? $content['html']
                        : '';

                    return [$code => [
                        'language_id' => $t->language_id,
                        'title' => $t->title,
                        'slug' => $t->slug,
                        'content' => $html,
                        'hero_heading' => $t->hero_heading,
                        'hero_subheading' => $t->hero_subheading,
                        'hero_cta_text' => $t->hero_cta_text,
                        'hero_cta_link' => $t->hero_cta_link,
                        'status' => $t->status,
                        'meta_title' => $t->meta_title,
                        'meta_description' => $t->meta_description,
                    ]];
                })
                ->all(),
        ];
    }

    /**
     * @return array<int, array{id: int, code: string, name: string}>
     */
    private function languageOptions(): array
    {
        return Language::active()
            ->get(['id', 'code', 'name'])
            ->map(fn (Language $lang): array => [
                'id' => $lang->id,
                'code' => $lang->code,
                'name' => $lang->name,
            ])
            ->values()
            ->all();
    }
}
