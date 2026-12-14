<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\Post;
use App\Models\Testimonial;
use App\Services\Media\MediaUsageFinder;
use App\Services\Media\SharedMediaPreserver;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class MediaController extends Controller
{
    /**
     * Koleksi media yang diizinkan per tipe model terikat.
     *
     * @var array<string, list<string>>
     */
    private const COLLECTION_ALLOWLIST = [
        'Post' => ['featured'],
        'Page' => ['hero_image'],
        'Testimonial' => ['photo'],
    ];

    public function __construct(
        private readonly MediaUsageFinder $usageFinder,
        private readonly SharedMediaPreserver $sharedMediaPreserver,
    ) {}

    /**
     * Daftar pustaka media bersama dengan pencarian, filter jenis berkas, dan pelacakan pemakaian.
     */
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('media.viewAny') ?? false, 403);

        $search = trim($request->string('search')->value());
        $type = $this->normalizeTypeFilter($request->string('type')->value());

        $paginator = $this->filteredMediaQuery($search, $type)
            ->latest()
            ->paginate(24)
            ->withQueryString();

        $usageMap = $this->usageFinder->mapFor($paginator->getCollection(), $request->user());

        $media = $paginator->through(
            fn (Media $item): array => $this->serializeMedia($item, $usageMap[$item->id] ?? []),
        );

        return Inertia::render('admin/media/index', [
            'media' => $media,
            'filters' => [
                'search' => $search !== '' ? $search : null,
                'type' => $type,
            ],
            'locales' => Language::active()
                ->get(['code', 'name'])
                ->map(fn (Language $lang): array => [
                    'code' => $lang->code,
                    'name' => $lang->name,
                ])
                ->all(),
        ]);
    }

    /**
     * Data ringkas terpaginasi untuk modal pemilih media tanpa navigasi Inertia.
     */
    public function picker(Request $request): JsonResponse
    {
        $search = trim($request->string('search')->value());
        $type = $this->normalizeTypeFilter($request->string('type')->value());

        $paginator = $this->filteredMediaQuery($search, $type)
            ->latest()
            ->paginate(24);

        $items = $paginator->getCollection()
            ->map(fn (Media $item): array => $this->serializeMedia($item))
            ->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * Unggah berkas ke Pustaka Media bersama (tanpa ID model/collection)
     * atau ke koleksi model spesifik bila model_type dikirim.
     */
    public function store(Request $request): RedirectResponse|JsonResponse
    {
        if ($request->filled('model_type')) {
            $validated = $request->validate([
                // SVG sengaja ditolak untuk mencegah XSS berbasis file.
                'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
                'model_type' => ['required', 'in:Post,Page,Testimonial'],
                'model_id' => ['required', 'integer'],
                'collection' => [
                    'required',
                    'string',
                    'max:100',
                    Rule::in(self::COLLECTION_ALLOWLIST[$request->input('model_type')] ?? []),
                ],
                'alt' => ['nullable', 'string', 'max:255'],
            ]);

            $model = $this->resolveModel($validated['model_type'], (int) $validated['model_id']);
            $this->authorize('update', $model);
            $file = $request->file('file');

            abort_unless($file instanceof UploadedFile, 422, 'Berkas unggahan tidak valid.');

            // Koleksi tujuan bersifat singleFile: berkas lama yang URL-nya
            // masih dipakai (termasuk di body/revisi pemilik sendiri atau
            // konten lain) dipindahkan ke pustaka lebih dulu dalam satu
            // transaksi agar tidak ikut terhapus saat diganti.
            $media = DB::transaction(function () use ($model, $validated, $request, $file): Media {
                $this->sharedMediaPreserver->preserveCollectionMedia(
                    $model,
                    $validated['collection'],
                    $request->user()?->id,
                );

                $uploaded = $model
                    ->addMedia($file)
                    ->withCustomProperties(['alt' => $validated['alt'] ?? ''])
                    ->toMediaCollection($validated['collection']);

                if ($model instanceof Testimonial && $validated['collection'] === 'photo') {
                    $model->update(['photo_media_id' => $uploaded->id]);
                }

                return $uploaded;
            });

            return back()->with('success', 'Berkas berhasil diunggah: '.$media->file_name);
        }

        // Alur sederhana Pustaka Media bersama: mendukung gambar & dokumen PDF publikasi instansi.
        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:20480'],
            'alt' => ['nullable', 'string', 'max:255'],
            'title' => ['nullable', 'string', 'max:255'],
        ]);

        $file = $request->file('file');
        abort_unless($file instanceof UploadedFile, 422, 'Berkas unggahan tidak valid.');

        $isPdf = $file->getMimeType() === 'application/pdf';

        // Batas gambar tetap 10 MB berdasarkan deteksi magic bytes server; PDF diizinkan hingga 20 MB.
        if (! $isPdf && $file->getSize() > 10 * 1024 * 1024) {
            throw ValidationException::withMessages([
                'file' => 'Ukuran gambar maksimal 10 MB.',
            ]);
        }

        $container = MediaLibraryItem::query()->create([
            'uploaded_by' => $request->user()?->id,
            'title' => $validated['title'] ?? ($validated['alt'] ?? null),
            'is_temporary' => false,
        ]);

        $collection = $isPdf ? 'documents' : 'library';
        $media = $container
            ->addMedia($file)
            ->withCustomProperties(['alt' => $validated['alt'] ?? ''])
            ->toMediaCollection($collection);

        if ($request->expectsJson()) {
            return response()->json(['data' => $this->serializeMedia($media)], 201);
        }

        return back()->with('success', 'Berkas berhasil diunggah ke pustaka: '.$media->file_name);
    }

    /**
     * Unggah cepat dari editor Tiptap atau modal pemilih media (selalu JSON).
     * Mendukung baik Post/Page yang sudah tersimpan maupun draf baru (tanpa model_id).
     */
    public function quickUpload(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:20480'],
            'model_type' => ['nullable', 'in:Post,Page'],
            'model_id' => ['nullable', 'integer'],
            'alt' => ['nullable', 'string', 'max:255'],
            'temporary' => ['nullable', 'boolean'],
        ]);

        $file = $request->file('file');
        abort_unless($file instanceof UploadedFile, 422, 'Berkas unggahan tidak valid.');

        $isPdf = $file->getMimeType() === 'application/pdf';

        if (! $isPdf && $file->getSize() > 10 * 1024 * 1024) {
            throw ValidationException::withMessages([
                'file' => 'Ukuran gambar maksimal 10 MB.',
            ]);
        }

        if (! empty($validated['model_type']) && ! empty($validated['model_id'])) {
            abort_if($isPdf, 422, 'Gambar sisipan artikel harus berformat JPG, PNG, atau WebP.');

            $model = $this->resolveModel($validated['model_type'], (int) $validated['model_id']);
            $this->authorize('update', $model);

            $media = $model
                ->addMedia($file)
                ->withCustomProperties(['alt' => $validated['alt'] ?? ''])
                ->toMediaCollection('content');

            return response()->json(['data' => $this->serializeMedia($media)]);
        }

        $isTemporary = array_key_exists('temporary', $validated)
            ? (bool) $validated['temporary']
            : true;

        $container = MediaLibraryItem::query()->create([
            'uploaded_by' => $request->user()?->id,
            'title' => $validated['alt'] ?? null,
            'is_temporary' => $isTemporary,
        ]);

        $media = $container
            ->addMedia($file)
            ->withCustomProperties(['alt' => $validated['alt'] ?? ''])
            ->toMediaCollection($isPdf ? 'documents' : 'library');

        return response()->json(['data' => $this->serializeMedia($media)]);
    }

    /**
     * Perbarui teks penjelasan gambar (alt text) beserta override per bahasa.
     */
    public function update(Request $request, Media $media): RedirectResponse
    {
        $validated = $request->validate([
            'alt' => ['nullable', 'string', 'max:255'],
            'alt_overrides' => ['nullable', 'array'],
            'alt_overrides.*' => ['nullable', 'string', 'max:255'],
        ]);

        $this->authorizeMediaMutation($request, $media);

        $overrides = array_filter(
            $validated['alt_overrides'] ?? [],
            fn (?string $value): bool => $value !== null && $value !== '',
        );

        $media->setCustomProperty('alt', $validated['alt'] ?? '');
        $media->setCustomProperty('alt_overrides', $overrides);
        $media->save();

        return back()->with('success', 'Deskripsi gambar (alt text) diperbarui.');
    }

    /**
     * Hapus berkas media dari pustaka.
     *
     * Berkas yang masih direferensikan di tempat lain (konten pengguna lain,
     * beranda/pengaturan, revisi, konten di Sampah, URL mentah di body/JSON)
     * tidak boleh dihapus oleh siapa pun lewat endpoint ini — tidak ada
     * parameter force. Pesan penolakan hanya menyebut jumlah pemakaian agar
     * judul/isi konten yang tidak berhak dilihat penghapus tidak bocor.
     */
    public function destroy(Request $request, Media $media): RedirectResponse
    {
        $this->authorizeMediaMutation($request, $media);

        DB::transaction(function () use ($request, $media): void {
            // Urutan kunci konsisten: media lebih dulu, baru media_library_items.
            $lockedMedia = Media::query()
                ->whereKey($media->id)
                ->lockForUpdate()
                ->first();

            if (! $lockedMedia instanceof Media) {
                return;
            }

            $lockedLibraryParent = $lockedMedia->model_type === MediaLibraryItem::class
                ? MediaLibraryItem::query()
                    ->whereKey($lockedMedia->model_id)
                    ->lockForUpdate()
                    ->first()
                : null;

            $blockingUsages = $this->usageFinder->blockingUsagesFor($lockedMedia, $request->user());

            if ($blockingUsages !== []) {
                throw ValidationException::withMessages([
                    'media' => 'Berkas masih digunakan di '.count($blockingUsages)
                        .' tempat lain dan tidak dapat dihapus. '
                        .'Hapus atau ganti referensinya terlebih dahulu.',
                ]);
            }

            $lockedMedia->delete();

            if ($lockedLibraryParent instanceof MediaLibraryItem && $lockedLibraryParent->media()->count() === 0) {
                $lockedLibraryParent->delete();
            }
        });

        return back()->with('success', 'Berkas media berhasil dihapus.');
    }

    /**
     * Otorisasi perubahan/penghapusan media (termasuk model induk yang berada di Sampah).
     * Fail-closed apabila model induk tidak dikenali atau sudah hilang.
     */
    private function authorizeMediaMutation(Request $request, Media $media): void
    {
        $parent = $this->resolveMediaParentWithTrashed($media);

        if ($parent instanceof Post || $parent instanceof Page || $parent instanceof Testimonial) {
            $this->authorize('update', $parent);

            return;
        }

        if ($parent instanceof MediaLibraryItem) {
            $user = $request->user();

            if (UserRole::isAuthorScoped($user)) {
                abort_unless($user !== null && $parent->uploaded_by === $user->id, 403);
            }

            return;
        }

        abort(403);
    }

    private function resolveMediaParentWithTrashed(Media $media): Post|Page|Testimonial|MediaLibraryItem|null
    {
        return match ($media->model_type) {
            Post::class => Post::withTrashed()->find($media->model_id),
            Page::class => Page::withTrashed()->find($media->model_id),
            Testimonial::class => Testimonial::query()->find($media->model_id),
            MediaLibraryItem::class => MediaLibraryItem::query()->find($media->model_id),
            default => null,
        };
    }

    private function normalizeTypeFilter(string $raw): string
    {
        return in_array($raw, ['image', 'pdf'], true) ? $raw : 'all';
    }

    /**
     * @return Builder<Media>
     */
    private function filteredMediaQuery(string $search, string $type): Builder
    {
        return Media::query()
            ->when($type === 'image', fn (Builder $query) => $query->where('mime_type', 'like', 'image/%'))
            ->when($type === 'pdf', fn (Builder $query) => $query->where('mime_type', 'application/pdf'))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $needle = SqlLike::contains($search);
                $query->where(function (Builder $sub) use ($needle): void {
                    $sub->whereRaw("LOWER(file_name) LIKE ? ESCAPE '\\'", [$needle])
                        ->orWhereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$needle])
                        ->orWhereRaw("LOWER(CAST(custom_properties AS TEXT)) LIKE ? ESCAPE '\\'", [$needle]);
                });
            });
    }

    /**
     * Resolve model parent media dari tipe & id.
     */
    private function resolveModel(string $modelType, int $modelId): Post|Page|Testimonial
    {
        $class = match ($modelType) {
            'Post' => Post::class,
            'Page' => Page::class,
            'Testimonial' => Testimonial::class,
            default => abort(422, 'Tipe model tidak didukung.'),
        };

        return $class::query()->findOrFail($modelId);
    }

    /**
     * @param  list<array{type: string, label: string, url: ?string}>  $usages
     * @return array{
     *     id: int,
     *     file_name: string,
     *     mime_type: string,
     *     is_pdf: bool,
     *     size: int,
     *     collection_name: string,
     *     model_type: string,
     *     model_id: int|string,
     *     url: string,
     *     thumb_url: string,
     *     alt: string,
     *     alt_overrides: array<mixed>,
     *     usages: list<array{type: string, label: string, url: ?string}>,
     *     usage_count: int
     * }
     */
    private function serializeMedia(Media $media, array $usages = []): array
    {
        $url = $media->getUrl();
        $isPdf = $media->mime_type === 'application/pdf';

        return [
            'id' => $media->id,
            'file_name' => $media->file_name,
            'mime_type' => $media->mime_type,
            'is_pdf' => $isPdf,
            'size' => $media->size,
            'collection_name' => $media->collection_name,
            'model_type' => class_basename((string) $media->model_type),
            'model_id' => $media->model_id,
            'url' => $url,
            'thumb_url' => (! $isPdf && $media->hasGeneratedConversion('thumb'))
                ? $media->getUrl('thumb')
                : $url,
            'alt' => (string) ($media->getCustomProperty('alt') ?? ''),
            'alt_overrides' => (array) ($media->getCustomProperty('alt_overrides') ?? []),
            'usages' => $usages,
            'usage_count' => count($usages),
        ];
    }
}
