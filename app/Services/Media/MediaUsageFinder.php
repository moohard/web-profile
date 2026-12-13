<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Enums\UserRole;
use App\Models\Award;
use App\Models\Banner;
use App\Models\GalleryImage;
use App\Models\HomepageLink;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use App\Models\User;
use App\Models\WidgetTranslation;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class MediaUsageFinder
{
    /**
     * Petakan lokasi pemakaian setiap item media secara batch (termasuk Galeri, Menu,
     * Widget, Inovasi, Beranda, Post, Halaman, Testimoni, dan Pengaturan).
     * Bila $viewer diberikan, label & URL disamarkan untuk bagian yang tidak berhak diakses $viewer.
     *
     * @param  Collection<int, Media>  $mediaItems
     * @return array<int, list<array{type: string, label: string, url: ?string}>>
     */
    public function mapFor(Collection $mediaItems, ?User $viewer = null): array
    {
        if ($mediaItems->isEmpty()) {
            return [];
        }

        $langId = Language::query()->where('is_default', true)->value('id')
            ?? Language::query()->value('id');

        // Kumpulkan seluruh path & URL kandidat untuk filter query database yang hemat memori.
        $needlesByMediaId = [];
        $allPathNeedles = [];

        foreach ($mediaItems as $media) {
            $fullUrl = $media->getUrl();
            $pathUrl = (string) (parse_url($fullUrl, PHP_URL_PATH) ?: $fullUrl);
            $pair = array_values(array_unique(array_filter([$fullUrl, $pathUrl])));
            $needlesByMediaId[$media->id] = $pair;

            if ($pathUrl !== '') {
                $allPathNeedles[] = $pathUrl;
            }
        }

        $uniquePathNeedles = array_values(array_unique($allPathNeedles));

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
            ->whereIn('photo_media_id', $mediaItems->pluck('id')->all())
            ->get(['id', 'author_name', 'photo_media_id'])
            ->groupBy('photo_media_id');

        // Hanya tarik baris yang nyata mengandung salah satu path media pada batch halaman ini.
        $postBodies = $uniquePathNeedles === []
            ? collect()
            : PostTranslation::query()
                ->with(['post' => fn ($q) => $q->withTrashed()])
                ->whereNotNull('body')
                ->where(function (Builder $query) use ($uniquePathNeedles): void {
                    foreach ($uniquePathNeedles as $needle) {
                        $query->orWhereRaw("LOWER(body) LIKE ? ESCAPE '\\'", [SqlLike::contains($needle)]);
                    }
                })
                ->get(['post_id', 'language_id', 'title', 'body']);

        $pageTranslations = $uniquePathNeedles === []
            ? collect()
            : PageTranslation::query()
                ->where(function ($query) use ($uniquePathNeedles): void {
                    foreach ($uniquePathNeedles as $needle) {
                        $fileName = basename($needle);
                        $token = $fileName !== '' ? $fileName : $needle;
                        $query->orWhereRaw("LOWER(CAST(content AS TEXT)) LIKE ? ESCAPE '\\'", [SqlLike::contains($token)]);
                    }
                })
                ->get(['page_id', 'language_id', 'title', 'content']);

        $pagesWithHero = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Page::query()->with('translations')->whereNotNull('hero_image'),
                "LOWER(hero_image) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'hero_image']);

        $galleryImages = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                GalleryImage::query()->with('gallery.translations'),
                "LOWER(path) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'gallery_id', 'path']);

        $widgetTranslations = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                WidgetTranslation::query()->whereNotNull('content'),
                "LOWER(content) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'widget_id', 'title', 'content']);

        $menuItems = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                MenuItem::query()->with('translations')->whereNotNull('url'),
                "LOWER(url) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'menu_id', 'url']);

        $banners = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Banner::query()->whereNotNull('image_path'),
                "LOWER(image_path) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'title', 'image_path']);

        $awards = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Award::query()->whereNotNull('image_path'),
                "LOWER(image_path) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'title', 'image_path']);

        $zones = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                IntegrityZone::query()->whereNotNull('image_path'),
                "LOWER(image_path) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'title', 'image_path']);

        $innovations = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                Innovation::query()->whereNotNull('link'),
                "LOWER(link) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'title', 'link']);

        $homepageLinks = $uniquePathNeedles === []
            ? collect()
            : $this->whereMatchesNeedles(
                HomepageLink::query()->whereNotNull('url'),
                "LOWER(url) LIKE ? ESCAPE '\\'",
                $uniquePathNeedles,
            )->get(['id', 'title', 'url']);

        $site = app(SiteSettings::class);
        $seo = app(SeoSettings::class);

        $viewerAuthorScoped = UserRole::isAuthorScoped($viewer);
        $canViewPages = $viewer === null || $viewer->can('pages.viewAny');
        $canViewTestimonials = $viewer === null || $viewer->can('testimonials.viewAny');
        $canViewGalleries = $viewer === null || $viewer->can('galleries.viewAny');
        $canViewAppearance = $viewer === null || $viewer->can('admin.access-appearance');
        $canViewSettings = $viewer === null || $viewer->can('settings.viewAny') || $viewer->can('admin.access-system');

        $result = [];

        foreach ($mediaItems as $media) {
            $usages = [];
            $seenKeys = [];
            $needles = $needlesByMediaId[$media->id] ?? [];

            $addUsage = static function (
                string $key,
                string $type,
                string $label,
                ?string $url,
                bool $allowed = true,
            ) use (&$usages, &$seenKeys): void {
                if (isset($seenKeys[$key])) {
                    return;
                }

                $seenKeys[$key] = true;
                $usages[] = $allowed
                    ? ['type' => $type, 'label' => $label, 'url' => $url]
                    : ['type' => 'Restricted', 'label' => 'Digunakan pada bagian lain website', 'url' => null];
            };

            // 1. Keterkaitan model langsung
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
                    );
                }
            }

            foreach ($testimonialsByPhotoMedia->get($media->id, collect()) as $testimonial) {
                $addUsage(
                    "testimonial:{$testimonial->id}",
                    'Testimonial',
                    "Testimoni: {$testimonial->author_name}",
                    route('admin.testimonials.index'),
                    $canViewTestimonials,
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

            foreach ($pageTranslations as $tr) {
                $html = is_array($tr->content) ? (string) ($tr->content['html'] ?? '') : '';

                if ($html !== '' && $this->containsAny($html, $needles)) {
                    $title = $tr->title !== '' ? $tr->title : "Halaman #{$tr->page_id}";
                    $addUsage(
                        "page:{$tr->page_id}",
                        'Page',
                        "Halaman: {$title}",
                        route('admin.pages.edit', $tr->page_id),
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
                        route('admin.pages.edit', $page->id),
                        $canViewPages,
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

            foreach ($menuItems as $mi) {
                if ($this->containsAny((string) $mi->url, $needles)) {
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
                if ($this->containsAny((string) $banner->image_path, $needles)) {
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
                if ($this->containsAny((string) $award->image_path, $needles)) {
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
                if ($this->containsAny((string) $zone->image_path, $needles)) {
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

            foreach ([
                'Logo Website' => $site->logo_path,
                'Favicon Website' => $site->favicon_path,
                'Media Hero Beranda' => $site->hero_media_path,
                'Gambar OG SEO' => $seo->og_default_image_path,
            ] as $settingLabel => $settingPath) {
                if (is_string($settingPath) && $settingPath !== '' && $this->containsAny($settingPath, $needles)) {
                    $addUsage(
                        "setting:{$settingLabel}",
                        'Setting',
                        "Pengaturan: {$settingLabel}",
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
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  literal-string  $sqlCondition
     * @param  list<string>  $needles
     * @return Builder<TModel>
     */
    private function whereMatchesNeedles(Builder $query, string $sqlCondition, array $needles): Builder
    {
        return $query->where(function ($sub) use ($sqlCondition, $needles): void {
            foreach ($needles as $needle) {
                $sub->orWhereRaw($sqlCondition, [SqlLike::contains($needle)]);
            }
        });
    }

    /**
     * @param  list<string>  $needles
     */
    private function containsAny(string $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if ($needle !== '' && str_contains($haystack, $needle)) {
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
