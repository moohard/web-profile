<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Enums\UserRole;
use App\Models\Award;
use App\Models\Banner;
use App\Models\ContentRevision;
use App\Models\GalleryImage;
use App\Models\HomepageLink;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\SettingTranslation;
use App\Models\Testimonial;
use App\Models\User;
use App\Models\Widget;
use App\Models\WidgetTranslation;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Settings\WhatsappSettings;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Throwable;

class MediaUsageFinder
{
    /**
     * Ukuran sub-batch maksimum per putaran query DB agar pohon ekspresi
     * `OR LIKE` tetap ringkas (maks. ~200 klausa pada tabel 4-kolom seperti
     * Banner, jauh di bawah batas kedalaman ekspresi SQLite 1.000 maupun
     * batas parameter query pada pustaka berskala ribuan berkas).
     */
    private const COLLECT_BATCH_SIZE = 25;

    /**
     * Petakan lokasi pemakaian setiap item media secara batch.
     *
     * Cakupan referensi retained yang diaudit: keterkaitan model langsung
     * (featured/hero/photo + photo_media_id), URL mentah di body PostTranslation
     * (termasuk post di Sampah), JSON content + hero_cta_link PageTranslation
     * (termasuk halaman di Sampah), hero_image halaman withTrashed, body/payload
     * ContentRevision, Galeri, Widget (content terjemahan + config JSON), Menu
     * (url + link_ref), Banner (image/video/CTA), Penghargaan & Zona Integritas
     * (image + link), Inovasi, Tautan Beranda, isi Testimoni, SettingTranslation,
     * dan seluruh properti string/array Site/Seo/Whatsapp settings (logo,
     * favicon, hero beranda, OG image, JSON beranda, tautan sosial, dll).
     *
     * Bila $viewer diberikan, label & URL disamarkan untuk bagian yang tidak
     * berhak diakses $viewer (judul/isi konten pengguna lain tidak bocor).
     *
     * @param  Collection<int, Media>  $mediaItems
     * @return array<int, list<array{type: string, label: string, url: ?string}>>
     */
    public function mapFor(Collection $mediaItems, ?User $viewer = null): array
    {
        $result = [];

        foreach ($this->collectUsages($mediaItems, $viewer) as $mediaId => $usages) {
            $result[$mediaId] = array_map(
                static fn (array $usage): array => [
                    'type' => $usage['type'],
                    'label' => $usage['label'],
                    'url' => $usage['url'],
                ],
                $usages,
            );
        }

        return $result;
    }

    /**
     * Pemakaian yang menghalangi penghapusan berkas: seluruh referensi selain
     * keterkaitan kepemilikan langsungnya sendiri (mis. media featured milik
     * sebuah Post). Referensi URL mentah — termasuk dari model pemilik yang
     * sama, revisi, konten di Sampah, dan beranda/pengaturan — tetap menghalangi.
     *
     * @return list<array{type: string, label: string, url: ?string, key: string}>
     */
    public function blockingUsagesFor(Media $media, ?User $viewer = null): array
    {
        $usages = $this->collectUsages(collect([$media]), $viewer)[$media->id] ?? [];

        return array_values(array_map(
            static fn (array $usage): array => [
                'type' => $usage['type'],
                'label' => $usage['label'],
                'url' => $usage['url'],
                'key' => $usage['key'],
            ],
            array_filter($usages, static fn (array $usage): bool => ! $usage['owner']),
        ));
    }

    /**
     * Promosikan upload sementara menjadi permanen bila nyata direferensikan.
     * Titik integrasi untuk jalur simpan konten (Post/Page/beranda/dll) agar
     * media yang baru dipakai tidak lagi berstatus sementara; prune juga
     * mempromosikan saat menemukan referensi, jadi ini pertahanan berlapis.
     */
    public function promoteIfReferenced(Media $media): bool
    {
        if ($media->model_type !== MediaLibraryItem::class) {
            return false;
        }

        $item = MediaLibraryItem::query()->find($media->model_id);

        if (! $item instanceof MediaLibraryItem || ! $item->is_temporary) {
            return false;
        }

        if ($this->blockingUsagesFor($media) === []) {
            return false;
        }

        $item->update(['is_temporary' => false]);

        return true;
    }

    /**
     * Promosikan upload sementara yang kini nyata direferensikan secara
     * terbatas per batch (chunkById) untuk utilitas pemeliharaan/audit.
     * Jalur simpan konten utama (Post/Page/Beranda/Pengaturan/dll) sudah
     * melakukan promosi terarah berbasis ID di dalam transaksi melalui
     * `MediaReferenceGuard::lockValidateAndPromote()`.
     */
    public function promoteReferencedTemporaryMedia(int $batchSize = 50): int
    {
        $promotedCount = 0;

        MediaLibraryItem::query()
            ->with('media')
            ->where('is_temporary', true)
            ->chunkById(max(1, $batchSize), function (Collection $temporaryItems) use (&$promotedCount): void {
                $allMedia = $temporaryItems
                    ->flatMap(fn (MediaLibraryItem $item) => $item->media)
                    ->values();

                if ($allMedia->isEmpty()) {
                    return;
                }

                $usagesByMediaId = $this->collectUsages($allMedia);
                $promotedIds = [];

                foreach ($temporaryItems as $item) {
                    $isReferenced = $item->media->contains(
                        fn (Media $media): bool => collect($usagesByMediaId[$media->id] ?? [])
                            ->contains(fn (array $usage): bool => ! $usage['owner']),
                    );

                    if ($isReferenced) {
                        $promotedIds[] = $item->id;
                    }
                }

                if ($promotedIds !== []) {
                    MediaLibraryItem::query()
                        ->whereIn('id', $promotedIds)
                        ->update(['is_temporary' => false]);
                    $promotedCount += count($promotedIds);
                }
            });

        return $promotedCount;
    }

    /**
     * @param  Collection<int, Media>  $mediaItems
     * @return array<int, list<array{key: string, type: string, label: string, url: ?string, owner: bool}>>
     */
    private function collectUsages(Collection $mediaItems, ?User $viewer = null): array
    {
        if ($mediaItems->isEmpty()) {
            return [];
        }

        $langId = Language::query()->where('is_default', true)->value('id')
            ?? Language::query()->value('id');
        $langId = $langId !== null ? (int) $langId : null;
        $settingsValues = $this->settingsValues();

        $permissions = [
            'viewerAuthorScoped' => UserRole::isAuthorScoped($viewer),
            'canViewPages' => $viewer === null || $viewer->can('pages.viewAny'),
            'canViewTestimonials' => $viewer === null || $viewer->can('testimonials.viewAny'),
            'canViewGalleries' => $viewer === null || $viewer->can('galleries.viewAny'),
            'canViewAppearance' => $viewer === null || $viewer->can('admin.access-appearance'),
            'canViewSettings' => $viewer === null || $viewer->can('settings.viewAny') || $viewer->can('admin.access-system'),
        ];

        $result = [];

        foreach ($mediaItems->values()->chunk(self::COLLECT_BATCH_SIZE) as $batch) {
            foreach ($this->collectBatchUsages($batch->values(), $viewer, $langId, $settingsValues, $permissions) as $mediaId => $usages) {
                $result[$mediaId] = $usages;
            }
        }

        return $result;
    }

    /**
     * @param  Collection<int, Media>  $mediaItems
     * @param  list<array{key: string, label: string, value: string}>  $settingsValues
     * @param  array{
     *     viewerAuthorScoped: bool,
     *     canViewPages: bool,
     *     canViewTestimonials: bool,
     *     canViewGalleries: bool,
     *     canViewAppearance: bool,
     *     canViewSettings: bool
     * }  $permissions
     * @return array<int, list<array{key: string, type: string, label: string, url: ?string, owner: bool}>>
     */
    private function collectBatchUsages(
        Collection $mediaItems,
        ?User $viewer,
        ?int $langId,
        array $settingsValues,
        array $permissions,
    ): array {
        // Kumpulkan seluruh path & URL kandidat untuk filter query database yang hemat memori.
        $needlesByMediaId = [];
        $allPrefilterNeedles = [];
        $allJsonTokens = [];

        foreach ($mediaItems as $media) {
            $needles = $this->needlesFor($media);
            $needlesByMediaId[$media->id] = $needles['verify'];
            $allPrefilterNeedles = [...$allPrefilterNeedles, ...$needles['prefilter']];
            $allJsonTokens = [...$allJsonTokens, ...$needles['json_tokens']];
        }

        $uniquePrefilterNeedles = array_values(array_unique($allPrefilterNeedles));
        $uniqueFileNameTokens = array_values(array_unique($allJsonTokens));
        $mediaIds = $mediaItems->pluck('id')->all();

        $postIds = $mediaItems
            ->filter(fn (Media $m): bool => $m->model_type === Post::class)
            ->pluck('model_id')
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        $pageIds = $mediaItems
            ->filter(fn (Media $m): bool => $m->model_type === Page::class)
            ->pluck('model_id')
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        $testimonialIds = $mediaItems
            ->filter(fn (Media $m): bool => $m->model_type === Testimonial::class)
            ->pluck('model_id')
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        $postsById = $postIds->isNotEmpty()
            ? Post::withTrashed()
                ->with('translations')
                ->whereIn('id', $postIds)
                ->get()
                ->keyBy('id')
            : collect();

        $pagesById = $pageIds->isNotEmpty()
            ? Page::withTrashed()
                ->with('translations')
                ->whereIn('id', $pageIds)
                ->get()
                ->keyBy('id')
            : collect();

        $testimonialsById = $testimonialIds->isNotEmpty()
            ? Testimonial::query()
                ->whereIn('id', $testimonialIds)
                ->get(['id', 'author_name'])
                ->keyBy('id')
            : collect();

        $testimonialsByPhotoMedia = Testimonial::query()
            ->whereIn('photo_media_id', $mediaIds)
            ->get(['id', 'author_name', 'photo_media_id'])
            ->groupBy('photo_media_id');

        // Hanya tarik baris yang nyata mengandung salah satu path media pada batch ini.
        $postBodies = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                PostTranslation::query()
                    ->with(['post' => fn ($q) => $q->withTrashed()])
                    ->whereNotNull('body'),
                ['body'],
                $uniquePrefilterNeedles,
            )->get(['post_id', 'language_id', 'title', 'body']);

        // JSON content dicari lewat token nama berkas (slash ter-escape di JSON
        // mentah), lalu diverifikasi di PHP terhadap seluruh struktur content —
        // bukan hanya key `html` — plus hero_cta_link sebagai URL mentah.
        $isPgsql = DB::connection()->getDriverName() === 'pgsql';
        $fileTokenPattern = $isPgsql ? $this->buildPostgresRegex($uniqueFileNameTokens) : '';
        $needlePattern = $isPgsql ? $this->buildPostgresRegex($uniquePrefilterNeedles) : '';

        $pageTranslations = ($uniqueFileNameTokens === [] && $uniquePrefilterNeedles === [])
            ? collect()
            : PageTranslation::query()
                ->with(['page' => fn ($q) => $q->withTrashed()])
                ->where(function ($query) use ($isPgsql, $fileTokenPattern, $needlePattern, $uniqueFileNameTokens, $uniquePrefilterNeedles): void {
                    if ($uniqueFileNameTokens !== []) {
                        $query->orWhere(function ($sub) use ($isPgsql, $fileTokenPattern, $uniqueFileNameTokens): void {
                            $sub->whereNotNull('content');
                            if ($isPgsql) {
                                $sub->whereRaw('CAST(content AS TEXT) ~* ?', [$fileTokenPattern]);
                            } else {
                                $sub->where(function ($inner) use ($uniqueFileNameTokens): void {
                                    foreach ($uniqueFileNameTokens as $token) {
                                        $inner->orWhereRaw("LOWER(CAST(content AS TEXT)) LIKE ? ESCAPE '\\'", [SqlLike::contains($token)]);
                                    }
                                });
                            }
                        });
                    }

                    if ($uniquePrefilterNeedles !== []) {
                        $query->orWhere(function ($sub) use ($isPgsql, $needlePattern, $uniquePrefilterNeedles): void {
                            $sub->whereNotNull('hero_cta_link');
                            if ($isPgsql) {
                                $sub->whereRaw('hero_cta_link ~* ?', [$needlePattern]);
                            } else {
                                $sub->where(function ($inner) use ($uniquePrefilterNeedles): void {
                                    foreach ($uniquePrefilterNeedles as $needle) {
                                        $inner->orWhereRaw("LOWER(hero_cta_link) LIKE ? ESCAPE '\\'", [SqlLike::contains($needle)]);
                                    }
                                });
                            }
                        });
                    }
                })
                ->get(['page_id', 'language_id', 'title', 'content', 'hero_cta_link']);

        // hero_image halaman di Sampah tetap retained: halaman bisa dipulihkan.
        $pagesWithHero = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Page::withTrashed()->with('translations')->whereNotNull('hero_image'),
                ['hero_image'],
                $uniquePrefilterNeedles,
            )->get(['id', 'hero_image', 'deleted_at']);

        // Revisi retained (maks. 50 per terjemahan) dapat dipulihkan, jadi
        // referensi di body maupun payload JSON sama-sama menghalangi hapus.
        $revisions = ($uniqueFileNameTokens === [] && $uniquePrefilterNeedles === [])
            ? collect()
            : ContentRevision::query()
                ->where(function ($query) use ($isPgsql, $fileTokenPattern, $needlePattern, $uniqueFileNameTokens, $uniquePrefilterNeedles): void {
                    if ($uniquePrefilterNeedles !== []) {
                        $query->orWhere(function ($sub) use ($isPgsql, $needlePattern, $uniquePrefilterNeedles): void {
                            $sub->whereNotNull('body');
                            if ($isPgsql) {
                                $sub->whereRaw('body ~* ?', [$needlePattern]);
                            } else {
                                $sub->where(function ($inner) use ($uniquePrefilterNeedles): void {
                                    foreach ($uniquePrefilterNeedles as $needle) {
                                        $inner->orWhereRaw("LOWER(body) LIKE ? ESCAPE '\\'", [SqlLike::contains($needle)]);
                                    }
                                });
                            }
                        });
                    }

                    if ($uniqueFileNameTokens !== []) {
                        $query->orWhere(function ($sub) use ($isPgsql, $fileTokenPattern, $uniqueFileNameTokens): void {
                            $sub->whereNotNull('payload');
                            if ($isPgsql) {
                                $sub->whereRaw('CAST(payload AS TEXT) ~* ?', [$fileTokenPattern]);
                            } else {
                                $sub->where(function ($inner) use ($uniqueFileNameTokens): void {
                                    foreach ($uniqueFileNameTokens as $token) {
                                        $inner->orWhereRaw("LOWER(CAST(payload AS TEXT)) LIKE ? ESCAPE '\\'", [SqlLike::contains($token)]);
                                    }
                                });
                            }
                        });
                    }
                })
                ->get(['id', 'revisionable_type', 'revisionable_id', 'title', 'body', 'payload']);

        $revisionPostIds = $revisions
            ->where('revisionable_type', Post::class)
            ->pluck('revisionable_id')
            ->unique()
            ->values();

        $revisionPageIds = $revisions
            ->where('revisionable_type', Page::class)
            ->pluck('revisionable_id')
            ->unique()
            ->values();

        $revisionPostsById = $revisionPostIds->isNotEmpty()
            ? Post::withTrashed()->whereIn('id', $revisionPostIds)->get(['id', 'author_id', 'deleted_at'])->keyBy('id')
            : collect();

        $revisionPagesById = $revisionPageIds->isNotEmpty()
            ? Page::withTrashed()->whereIn('id', $revisionPageIds)->get(['id', 'deleted_at'])->keyBy('id')
            : collect();

        $galleryImages = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                GalleryImage::query()->with('gallery.translations'),
                ['path'],
                $uniquePrefilterNeedles,
            )->get(['id', 'gallery_id', 'path']);

        $widgetTranslations = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                WidgetTranslation::query()->whereNotNull('content'),
                ['content'],
                $uniquePrefilterNeedles,
            )->get(['id', 'widget_id', 'title', 'content']);

        $widgets = $uniqueFileNameTokens === []
            ? collect()
            : $this->whereJsonTextMatchesTokens(Widget::query(), 'config', $uniqueFileNameTokens)
                ->get(['id', 'config']);

        $menuItems = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                MenuItem::query()->with('translations'),
                ['url', 'link_ref'],
                $uniquePrefilterNeedles,
            )->get(['id', 'menu_id', 'url', 'link_ref']);

        $banners = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Banner::query(),
                ['image_path', 'video_path', 'cta_link', 'secondary_cta_link'],
                $uniquePrefilterNeedles,
            )->get(['id', 'title', 'image_path', 'video_path', 'cta_link', 'secondary_cta_link']);

        $awards = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Award::query(),
                ['image_path', 'link'],
                $uniquePrefilterNeedles,
            )->get(['id', 'title', 'image_path', 'link']);

        $zones = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                IntegrityZone::query(),
                ['image_path', 'link'],
                $uniquePrefilterNeedles,
            )->get(['id', 'title', 'image_path', 'link']);

        $innovations = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Innovation::query()->whereNotNull('link'),
                ['link'],
                $uniquePrefilterNeedles,
            )->get(['id', 'title', 'link']);

        $homepageLinks = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                HomepageLink::query()->whereNotNull('url'),
                ['url'],
                $uniquePrefilterNeedles,
            )->get(['id', 'title', 'url']);

        $testimonialsByContent = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Testimonial::query(),
                ['content'],
                $uniquePrefilterNeedles,
            )->get(['id', 'author_name', 'content']);

        $settingTranslations = $uniquePrefilterNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                SettingTranslation::query()->whereNotNull('value'),
                ['value'],
                $uniquePrefilterNeedles,
            )->get(['id', 'key', 'value']);

        // Pra-serialisasi kolom JSON satu kali per baris kandidat (O(R)),
        // bukan berulang di dalam loop per-item media (O(M * R)).
        $pageTranslationTexts = [];
        foreach ($pageTranslations as $idx => $tr) {
            $pageTranslationTexts[$idx] = $this->jsonText($tr->content);
        }

        $revisionPayloadTexts = [];
        foreach ($revisions as $idx => $revision) {
            $revisionPayloadTexts[$idx] = $this->jsonText($revision->payload);
        }

        $widgetConfigTexts = [];
        foreach ($widgets as $idx => $widget) {
            $widgetConfigTexts[$idx] = $this->jsonText($widget->config);
        }

        $viewerAuthorScoped = $permissions['viewerAuthorScoped'];
        $canViewPages = $permissions['canViewPages'];
        $canViewTestimonials = $permissions['canViewTestimonials'];
        $canViewGalleries = $permissions['canViewGalleries'];
        $canViewAppearance = $permissions['canViewAppearance'];
        $canViewSettings = $permissions['canViewSettings'];

        $result = [];

        foreach ($mediaItems as $media) {
            $usages = [];
            $usageIndexByKey = [];
            $needles = $needlesByMediaId[$media->id] ?? [];

            $addUsage = static function (
                string $key,
                string $type,
                string $label,
                ?string $url,
                bool $allowed = true,
                bool $owner = false,
            ) use (&$usages, &$usageIndexByKey): void {
                if (isset($usageIndexByKey[$key])) {
                    // Referensi eksternal pada entitas yang sama menaikkan
                    // keterkaitan kepemilikan menjadi pemakaian penghalang.
                    if ($usages[$usageIndexByKey[$key]]['owner'] && ! $owner) {
                        $usages[$usageIndexByKey[$key]]['owner'] = false;
                    }

                    return;
                }

                $usageIndexByKey[$key] = count($usages);
                $usages[] = $allowed
                    ? ['key' => $key, 'type' => $type, 'label' => $label, 'url' => $url, 'owner' => $owner]
                    : ['key' => $key, 'type' => 'Restricted', 'label' => 'Digunakan pada bagian lain website', 'url' => null, 'owner' => $owner];
            };

            // 1. Keterkaitan model langsung (kepemilikan, bukan penghalang hapus)
            if ($media->model_type === Post::class) {
                $post = $postsById->get((int) $media->model_id);

                if ($post instanceof Post && $media->collection_name === 'featured') {
                    $allowed = ! $viewerAuthorScoped || ($viewer !== null && $post->author_id === $viewer->id);
                    $title = $this->postTitle($post, $langId);
                    $addUsage(
                        "post:{$post->id}",
                        'Post',
                        "Konten: {$title}",
                        $post->trashed() ? null : route('admin.posts.edit', $post->id),
                        $allowed,
                        owner: true,
                    );
                }
            } elseif ($media->model_type === Page::class) {
                $page = $pagesById->get((int) $media->model_id);

                if ($page instanceof Page && $media->collection_name === 'hero_image') {
                    $title = $this->pageTitle($page, $langId);
                    $addUsage(
                        "page:{$page->id}",
                        'Page',
                        "Halaman: {$title}",
                        $page->trashed() ? null : route('admin.pages.edit', $page->id),
                        $canViewPages,
                        owner: true,
                    );
                }
            } elseif ($media->model_type === Testimonial::class) {
                $testimonial = $testimonialsById->get((int) $media->model_id);

                if ($testimonial instanceof Testimonial) {
                    $addUsage(
                        "testimonial:{$testimonial->id}",
                        'Testimonial',
                        "Testimoni: {$testimonial->author_name}",
                        route('admin.testimonials.index'),
                        $canViewTestimonials,
                        owner: true,
                    );
                }
            }

            foreach ($testimonialsByPhotoMedia->get($media->id, collect()) as $testimonial) {
                $isOwner = $media->model_type === Testimonial::class
                    && (int) $media->model_id === $testimonial->id;

                $addUsage(
                    "testimonial:{$testimonial->id}",
                    'Testimonial',
                    "Testimoni: {$testimonial->author_name}",
                    route('admin.testimonials.index'),
                    $canViewTestimonials,
                    owner: $isOwner,
                );
            }

            // 2. Pencocokan URL/path media pada seluruh entitas konten & tampilan
            foreach ($postBodies as $tr) {
                if ($this->containsAny((string) $tr->body, $needles)) {
                    $ownerId = $tr->post?->author_id;
                    $allowed = ! $viewerAuthorScoped || ($viewer !== null && $ownerId === $viewer->id);
                    $title = $tr->title !== '' ? $tr->title : "Artikel #{$tr->post_id}";
                    $addUsage(
                        "post:{$tr->post_id}",
                        'Post',
                        "Konten: {$title}",
                        ($tr->post !== null && $tr->post->trashed()) ? null : route('admin.posts.edit', $tr->post_id),
                        $allowed,
                    );
                }
            }

            foreach ($pageTranslations as $idx => $tr) {
                $contentText = $pageTranslationTexts[$idx] ?? '';

                if ($this->containsAny($contentText, $needles)
                    || $this->containsAny((string) $tr->hero_cta_link, $needles)) {
                    $title = $tr->title !== '' ? $tr->title : "Halaman #{$tr->page_id}";
                    $addUsage(
                        "page:{$tr->page_id}",
                        'Page',
                        "Halaman: {$title}",
                        ($tr->page !== null && $tr->page->trashed()) ? null : route('admin.pages.edit', $tr->page_id),
                        $canViewPages,
                    );
                }
            }

            foreach ($pagesWithHero as $page) {
                if ($this->containsAny((string) $page->hero_image, $needles)) {
                    $title = $this->pageTitle($page, $langId);
                    $addUsage(
                        "page:{$page->id}",
                        'Page',
                        "Halaman: {$title}",
                        $page->trashed() ? null : route('admin.pages.edit', $page->id),
                        $canViewPages,
                    );
                }
            }

            foreach ($revisions as $idx => $revision) {
                if (! $this->containsAny((string) $revision->body, $needles)
                    && ! $this->containsAny($revisionPayloadTexts[$idx] ?? '', $needles)) {
                    continue;
                }

                $title = ($revision->title ?? '') !== '' ? $revision->title : 'Konten';
                $label = "Riwayat revisi: {$title}";

                if ($revision->revisionable_type === Post::class) {
                    $post = $revisionPostsById->get((int) $revision->revisionable_id);
                    $allowed = $post instanceof Post
                        && (! $viewerAuthorScoped || ($viewer !== null && $post->author_id === $viewer->id));
                    $addUsage(
                        "revision:post:{$revision->revisionable_id}",
                        'Revision',
                        $label,
                        ($post instanceof Post && ! $post->trashed())
                            ? route('admin.posts.edit', $revision->revisionable_id)
                            : null,
                        $viewer === null || $allowed,
                    );
                } elseif ($revision->revisionable_type === Page::class) {
                    $page = $revisionPagesById->get((int) $revision->revisionable_id);
                    $addUsage(
                        "revision:page:{$revision->revisionable_id}",
                        'Revision',
                        $label,
                        ($page instanceof Page && ! $page->trashed())
                            ? route('admin.pages.edit', $revision->revisionable_id)
                            : null,
                        $canViewPages,
                    );
                } else {
                    // Revisi yatim/tipe tak dikenal: fail-closed, tetap menghalangi.
                    $addUsage(
                        "revision:unknown:{$revision->id}",
                        'Revision',
                        $label,
                        null,
                        $viewer === null,
                    );
                }
            }

            foreach ($galleryImages as $galleryImage) {
                if ($this->containsAny((string) $galleryImage->path, $needles)) {
                    $galleryTr = $galleryImage->gallery !== null
                        ? ($galleryImage->gallery->translations->firstWhere('language_id', $langId)
                            ?? $galleryImage->gallery->translations->first())
                        : null;
                    $galleryTitle = $galleryTr !== null ? $galleryTr->title : "Galeri #{$galleryImage->gallery_id}";
                    $addUsage(
                        "gallery:{$galleryImage->gallery_id}",
                        'Gallery',
                        "Galeri: {$galleryTitle}",
                        route('admin.galleries.edit', $galleryImage->gallery_id),
                        $canViewGalleries,
                    );
                }
            }

            foreach ($widgetTranslations as $wt) {
                if ($this->containsAny((string) $wt->content, $needles)) {
                    $wTitle = ($wt->title ?? '') !== '' ? $wt->title : "Widget #{$wt->widget_id}";
                    $addUsage(
                        "widget:{$wt->widget_id}",
                        'Widget',
                        "Widget: {$wTitle}",
                        route('admin.widgets.index'),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($widgets as $idx => $widget) {
                if ($this->containsAny($widgetConfigTexts[$idx] ?? '', $needles)) {
                    $addUsage(
                        "widget:{$widget->id}",
                        'Widget',
                        "Konfigurasi widget #{$widget->id}",
                        route('admin.widgets.index'),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($menuItems as $mi) {
                if ($this->containsAny((string) $mi->url, $needles)
                    || $this->containsAny((string) $mi->link_ref, $needles)) {
                    $menuTr = $mi->translations->firstWhere('language_id', $langId)
                        ?? $mi->translations->first();
                    $mLabel = $menuTr !== null ? $menuTr->label : "Item Menu #{$mi->id}";
                    $addUsage(
                        "menu_item:{$mi->id}",
                        'MenuItem',
                        "Menu: {$mLabel}",
                        route('admin.menus.index'),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($banners as $banner) {
                if ($this->containsAny((string) $banner->image_path, $needles)
                    || $this->containsAny((string) $banner->video_path, $needles)
                    || $this->containsAny((string) $banner->cta_link, $needles)
                    || $this->containsAny((string) $banner->secondary_cta_link, $needles)) {
                    $addUsage(
                        "banner:{$banner->id}",
                        'Banner',
                        "Banner: {$banner->title}",
                        route('admin.banners.edit', $banner->id),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($awards as $award) {
                if ($this->containsAny((string) $award->image_path, $needles)
                    || $this->containsAny((string) $award->link, $needles)) {
                    $addUsage(
                        "award:{$award->id}",
                        'Award',
                        "Penghargaan: {$award->title}",
                        route('admin.awards.edit', $award->id),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($zones as $zone) {
                if ($this->containsAny((string) $zone->image_path, $needles)
                    || $this->containsAny((string) $zone->link, $needles)) {
                    $addUsage(
                        "zone:{$zone->id}",
                        'IntegrityZone',
                        "Zona Integritas: {$zone->title}",
                        route('admin.integrity-zones.edit', $zone->id),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($innovations as $innovation) {
                if ($this->containsAny((string) $innovation->link, $needles)) {
                    $addUsage(
                        "innovation:{$innovation->id}",
                        'Innovation',
                        "Inovasi: {$innovation->title}",
                        route('admin.innovations.edit', $innovation->id),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($homepageLinks as $link) {
                if ($this->containsAny((string) $link->url, $needles)) {
                    $addUsage(
                        "homepage_link:{$link->id}",
                        'HomepageLink',
                        "Tautan Beranda: {$link->title}",
                        route('admin.homepage-links.edit', $link->id),
                        $canViewAppearance,
                    );
                }
            }

            foreach ($testimonialsByContent as $testimonial) {
                if ($this->containsAny((string) $testimonial->content, $needles)) {
                    $addUsage(
                        "testimonial:{$testimonial->id}",
                        'Testimonial',
                        "Testimoni: {$testimonial->author_name}",
                        route('admin.testimonials.index'),
                        $canViewTestimonials,
                    );
                }
            }

            foreach ($settingTranslations as $settingTranslation) {
                if ($this->containsAny((string) $settingTranslation->value, $needles)) {
                    $addUsage(
                        "setting_translation:{$settingTranslation->key}",
                        'Setting',
                        'Pengaturan: Terjemahan website',
                        null,
                        $canViewSettings,
                    );
                }
            }

            foreach ($settingsValues as $setting) {
                if ($this->containsAny($setting['value'], $needles)) {
                    $addUsage(
                        $setting['key'],
                        'Setting',
                        "Pengaturan: {$setting['label']}",
                        null,
                        $canViewSettings,
                    );
                }
            }

            $result[$media->id] = $usages;
        }

        return $result;
    }

    /**
     * Varian URL/path yang mungkin tersimpan sebagai referensi mentah:
     * URL penuh, path absolut, path relatif, bentuk ter-encode per segmen,
     * dan direktori media (mencakup URL konversi/responsive di bawahnya).
     *
     * Untuk kolom JSON mentah (`PageTranslation.content`, `ContentRevision.payload`,
     * `Widget.config`), slash bisa tidak di-escape (`/{id}/`) maupun di-escape
     * (`\/{id}\/`), dan URL di dalamnya bisa berupa path URL-encoded (`%20`)
     * atau konversi (`/conversions/...-thumb.webp`). Karena itu `json_tokens`
     * memakai token segmen ID direktori (`/{id}/` & `\/{id}\/`) bila tersedia,
     * atau pasangan nama berkas mentah + `rawurlencode` untuk path non-standar.
     *
     * @return array{verify: list<string>, prefilter: list<string>, json_tokens: list<string>}
     */
    private function needlesFor(Media $media): array
    {
        $fullUrl = $media->getUrl();
        $pathUrl = (string) (parse_url($fullUrl, PHP_URL_PATH) ?: $fullUrl);
        $relativePath = ltrim($pathUrl, '/');
        $encodedPath = implode('/', array_map(
            static fn (string $segment): string => rawurlencode($segment),
            explode('/', $pathUrl),
        ));

        $directory = dirname($pathUrl);
        $relativeDirectory = ltrim($directory, '/');
        $encodedRelativeDirectory = implode('/', array_map(
            static fn (string $segment): string => rawurlencode($segment),
            explode('/', $relativeDirectory),
        ));
        $usesIdDirectory = basename($directory) === (string) $media->id && $relativeDirectory !== '';

        if ($usesIdDirectory) {
            $dirTokens = array_values(array_unique([
                $relativeDirectory.'/',
                $encodedRelativeDirectory.'/',
            ]));

            return [
                'verify' => $dirTokens,
                'prefilter' => $dirTokens,
                'json_tokens' => [
                    "/{$media->id}/",
                    "\\/{$media->id}\\/",
                ],
            ];
        }

        $rawFileName = basename($pathUrl);
        $encodedFileName = rawurlencode($rawFileName);
        $fallback = array_values(array_unique(array_filter([
            $pathUrl,
            $relativePath,
            $encodedPath,
            $fullUrl,
        ])));

        return [
            'verify' => $fallback,
            'prefilter' => array_values(array_unique(array_filter([$pathUrl, $relativePath, $encodedPath]))),
            'json_tokens' => array_values(array_unique(array_filter([$rawFileName, $encodedFileName]))),
        ];
    }

    /**
     * Seluruh nilai string (termasuk di dalam array/JSON string) dari
     * settings website, agar referensi beranda/pengaturan tidak terlewat
     * hanya karena tersimpan di properti selain logo/hero/OG.
     *
     * @return list<array{key: string, label: string, value: string}>
     */
    private function settingsValues(): array
    {
        $knownLabels = [
            'logo_path' => 'Logo Website',
            'favicon_path' => 'Favicon Website',
            'hero_media_path' => 'Media Hero Beranda',
            'og_default_image_path' => 'Gambar OG SEO',
        ];

        $values = [];

        foreach ([SiteSettings::class, SeoSettings::class, WhatsappSettings::class] as $settingsClass) {
            try {
                $settings = app($settingsClass);
            } catch (Throwable) {
                // Settings belum termigrasi/terisi di lingkungan ini: lewati
                // grup tersebut agar prune/force-delete tidak ikut crash.
                continue;
            }

            foreach (get_object_vars($settings) as $property => $value) {
                foreach ($this->flattenStrings($value) as $stringValue) {
                    if ($stringValue === '') {
                        continue;
                    }

                    $values[] = [
                        'key' => 'setting:'.class_basename($settings::class).':'.$property,
                        'label' => $knownLabels[$property] ?? 'Pengaturan Website',
                        'value' => $stringValue,
                    ];
                }
            }
        }

        return $values;
    }

    /**
     * @return list<string>
     */
    private function flattenStrings(mixed $value): array
    {
        if (is_string($value)) {
            return [$value];
        }

        if (! is_array($value)) {
            return [];
        }

        $strings = [];

        foreach ($value as $item) {
            $strings = [...$strings, ...$this->flattenStrings($item)];
        }

        return $strings;
    }

    /**
     * Teks JSON tanpa escape slash agar URL di dalamnya cocok dengan needle.
     */
    private function jsonText(mixed $value): string
    {
        if (is_string($value)) {
            return $value;
        }

        if (! is_array($value)) {
            return '';
        }

        return (string) json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  list<literal-string>  $columns  Nama kolom literal dari kode, bukan input pengguna.
     * @param  list<string>  $needles
     * @return Builder<TModel>
     */
    private function whereMatchesNeedles(Builder $query, array $columns, array $needles): Builder
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $pattern = $this->buildPostgresRegex($needles);

            return $query->where(function ($sub) use ($columns, $pattern): void {
                foreach ($columns as $column) {
                    $sub->orWhereRaw("{$column} ~* ?", [$pattern]);
                }
            });
        }

        return $query->where(function ($sub) use ($columns, $needles): void {
            foreach ($columns as $column) {
                foreach ($needles as $needle) {
                    $sub->orWhereRaw("LOWER({$column}) LIKE ? ESCAPE '\\'", [SqlLike::contains($needle)]);
                }
            }
        });
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  literal-string  $column  Nama kolom JSON literal dari kode, bukan input pengguna.
     * @param  list<string>  $tokens
     * @return Builder<TModel>
     */
    private function whereJsonTextMatchesTokens(Builder $query, string $column, array $tokens): Builder
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $pattern = $this->buildPostgresRegex($tokens);

            return $query->whereNotNull($column)
                ->whereRaw("CAST({$column} AS TEXT) ~* ?", [$pattern]);
        }

        return $query->whereNotNull($column)->where(function ($sub) use ($column, $tokens): void {
            foreach ($tokens as $token) {
                $sub->orWhereRaw("LOWER(CAST({$column} AS TEXT)) LIKE ? ESCAPE '\\'", [SqlLike::contains($token)]);
            }
        });
    }

    /**
     * Gabungkan beberapa literal needle menjadi satu pola POSIX ERE (`~*`)
     * pada PostgreSQL agar satu kolom TOAST besar (mis. body HTML >1 MB)
     * hanya dipindai satu kali oleh mesin DFA C tanpa alokasi `LOWER()`.
     *
     * @param  list<string>  $literals
     */
    private function buildPostgresRegex(array $literals): string
    {
        return implode('|', array_map(
            static fn (string $literal): string => (string) preg_replace(
                '/([.\\\\+*?\\[\\^\\]$(){}|])/',
                '\\\\$1',
                $literal,
            ),
            $literals,
        ));
    }

    /**
     * @param  list<string>  $needles
     */
    private function containsAny(string $haystack, array $needles): bool
    {
        if ($haystack === '') {
            return false;
        }

        foreach ($needles as $needle) {
            if ($needle === '') {
                continue;
            }

            // Needle URL/path ASCII memakai stripos() level-C (ratusan kali
            // lebih cepat pada HTML besar dibanding mb_stripos UTF-8 penuh);
            // mb_stripos tetap dipakai bila nama berkas mengandung karakter non-ASCII.
            $matched = preg_match('/[^\x00-\x7F]/', $needle) === 1
                ? mb_stripos($haystack, $needle) !== false
                : stripos($haystack, $needle) !== false;

            if ($matched) {
                return true;
            }
        }

        return false;
    }

    private function postTitle(Post $post, ?int $langId): string
    {
        $tr = ($langId !== null ? $post->translations->firstWhere('language_id', $langId) : null)
            ?? $post->translations->first();

        return $tr !== null && $tr->title !== '' ? $tr->title : "Artikel #{$post->id}";
    }

    private function pageTitle(Page $page, ?int $langId): string
    {
        $tr = ($langId !== null ? $page->translations->firstWhere('language_id', $langId) : null)
            ?? $page->translations->first();

        return $tr !== null && $tr->title !== '' ? $tr->title : "Halaman #{$page->id}";
    }
}
