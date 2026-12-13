<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Models\Award;
use App\Models\Banner;
use App\Models\HomepageLink;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use Illuminate\Support\Collection;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class MediaUsageFinder
{
    /**
     * Petakan lokasi pemakaian setiap item media secara batch agar bebas N+1.
     *
     * @param  Collection<int, Media>  $mediaItems
     * @return array<int, list<array{type: string, label: string, url: ?string}>>
     */
    public function mapFor(Collection $mediaItems): array
    {
        if ($mediaItems->isEmpty()) {
            return [];
        }

        $langId = Language::query()->where('is_default', true)->value('id')
            ?? Language::query()->value('id');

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

        // Muat korpus referensi URL sekali untuk batch halaman ini.
        $postBodies = PostTranslation::query()
            ->whereNotNull('body')
            ->where('body', 'like', '%/%')
            ->get(['post_id', 'language_id', 'title', 'body']);

        $pageTranslations = PageTranslation::query()
            ->get(['page_id', 'language_id', 'title', 'content']);

        $pagesWithHero = Page::query()
            ->with('translations')
            ->whereNotNull('hero_image')
            ->where('hero_image', '!=', '')
            ->get(['id', 'hero_image']);

        $banners = Banner::query()
            ->whereNotNull('image_path')
            ->get(['id', 'title', 'image_path']);

        $awards = Award::query()
            ->whereNotNull('image_path')
            ->get(['id', 'title', 'image_path']);

        $zones = IntegrityZone::query()
            ->whereNotNull('image_path')
            ->get(['id', 'title', 'image_path']);

        $homepageLinks = HomepageLink::query()
            ->whereNotNull('url')
            ->get(['id', 'title', 'url']);

        $site = app(SiteSettings::class);
        $seo = app(SeoSettings::class);

        $result = [];

        foreach ($mediaItems as $media) {
            $usages = [];
            $seenKeys = [];
            $addUsage = static function (string $key, string $type, string $label, ?string $url) use (&$usages, &$seenKeys): void {
                if (isset($seenKeys[$key])) {
                    return;
                }

                $seenKeys[$key] = true;
                $usages[] = [
                    'type' => $type,
                    'label' => $label,
                    'url' => $url,
                ];
            };

            // 1. Keterkaitan model langsung (mis. gambar unggulan artikel)
            if ($media->model_type === Post::class) {
                /** @var ?Post $post */
                $post = $postsById->get((int) $media->model_id);

                if ($post !== null && $media->collection_name === 'featured') {
                    $title = $this->postTitle($post, $langId);
                    $addUsage(
                        "post:{$post->id}",
                        'Post',
                        "Konten: {$title}",
                        route('admin.posts.edit', $post->id),
                    );
                }
            } elseif ($media->model_type === Page::class) {
                /** @var ?Page $page */
                $page = $pagesById->get((int) $media->model_id);

                if ($page !== null && $media->collection_name === 'hero_image') {
                    $title = $this->pageTitle($page, $langId);
                    $addUsage(
                        "page:{$page->id}",
                        'Page',
                        "Halaman: {$title}",
                        route('admin.pages.edit', $page->id),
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
                    );
                }
            }

            foreach ($testimonialsByPhotoMedia->get($media->id, collect()) as $testimonial) {
                $addUsage(
                    "testimonial:{$testimonial->id}",
                    'Testimonial',
                    "Testimoni: {$testimonial->author_name}",
                    route('admin.testimonials.index'),
                );
            }

            // 2. Pencocokan URL/path media pada isi HTML & pengaturan
            $fullUrl = $media->getUrl();
            $pathUrl = (string) (parse_url($fullUrl, PHP_URL_PATH) ?: $fullUrl);
            $needles = array_values(array_unique(array_filter([$fullUrl, $pathUrl])));

            foreach ($postBodies as $tr) {
                if ($this->containsAny((string) $tr->body, $needles)) {
                    $title = $tr->title !== '' ? $tr->title : "Artikel #{$tr->post_id}";
                    $addUsage(
                        "post:{$tr->post_id}",
                        'Post',
                        "Konten: {$title}",
                        route('admin.posts.edit', $tr->post_id),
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
                    );
                }
            }

            $result[$media->id] = $usages;
        }

        return $result;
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
