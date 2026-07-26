<?php

declare(strict_types=1);

namespace App\Support;

use App\Http\Controllers\Public\GalleryController;
use App\Http\Controllers\Public\TaxonomyController;
use App\Models\Category;
use App\Models\ContentType;
use App\Models\Gallery;
use App\Models\Language;
use App\Models\PageTranslation;
use App\Models\PostTranslation;
use App\Models\Tag;

/**
 * Resolve path publik (tanpa prefix locale) ke jenis konten yang sesuai.
 */
class PublicPathResolver
{
    /**
     * @return array<string, mixed> kind: home|archive|single|page|galleryArchive|gallerySingle|category|tag|notFound
     */
    public static function resolve(string $path): array
    {
        $path = trim($path, '/');
        if ($path === '') {
            return ['kind' => 'home'];
        }

        $segments = explode('/', $path);
        $langId = Language::current()->id;

        // Segment khusus (galeri, kategori, tag) diperiksa lebih dulu
        $special = self::resolveSpecialSegment($segments);

        if ($special !== null) {
            return $special;
        }

        // 2 segment: type/slug → single post
        if (count($segments) === 2) {
            [$typeSlug, $postSlug] = $segments;
            $type = ContentType::query()
                ->where('slug', $typeSlug)
                ->where('is_active', true)
                ->first();

            if ($type) {
                $translation = PostTranslation::query()
                    ->where('slug', $postSlug)
                    ->where('language_id', $langId)
                    ->whereHas('post', fn ($q) => $q->where('type_id', $type->id))
                    ->published()
                    ->first();

                if ($translation) {
                    return [
                        'kind' => 'single',
                        'post' => $translation->post,
                        'translation' => $translation,
                        'contentType' => $type,
                    ];
                }
            }

            return ['kind' => 'notFound'];
        }

        // 1 segment: archive content type atau page
        if (count($segments) === 1) {
            $slug = $segments[0];

            $type = ContentType::query()
                ->where('slug', $slug)
                ->where('is_active', true)
                ->first();

            if ($type) {
                return ['kind' => 'archive', 'contentType' => $type];
            }

            $pageTranslation = PageTranslation::query()
                ->where('slug', $slug)
                ->where('language_id', $langId)
                ->where('status', 'Published')
                ->whereHas('page')
                ->first();

            if ($pageTranslation) {
                return [
                    'kind' => 'page',
                    'page' => $pageTranslation->page,
                    'translation' => $pageTranslation,
                ];
            }
        }

        return ['kind' => 'notFound'];
    }

    /**
     * Galeri (`/galeri`, `/galeri/{slug}`), kategori (`/kategori/{slug}`)
     * dan tag (`/tag/{slug}`) — path tetap, tidak bergantung content type.
     *
     * @param  list<string>  $segments
     * @return array<string, mixed>|null
     */
    private static function resolveSpecialSegment(array $segments): ?array
    {
        $first = $segments[0];
        $second = $segments[1] ?? null;

        if ($first === GalleryController::SEGMENT && count($segments) <= 2) {
            if ($second === null) {
                return ['kind' => 'galleryArchive'];
            }

            $gallery = Gallery::query()->where('slug', $second)->where('is_active', true)->first();

            return $gallery === null
                ? ['kind' => 'notFound']
                : ['kind' => 'gallerySingle', 'gallery' => $gallery];
        }

        if ($first === TaxonomyController::CATEGORY_SEGMENT && count($segments) === 2) {
            $category = Category::query()->where('slug', $second)->first();

            return $category === null
                ? ['kind' => 'notFound']
                : ['kind' => 'category', 'category' => $category];
        }

        if ($first === TaxonomyController::TAG_SEGMENT && count($segments) === 2) {
            $tag = Tag::query()->where('slug', $second)->first();

            return $tag === null
                ? ['kind' => 'notFound']
                : ['kind' => 'tag', 'tag' => $tag];
        }

        return null;
    }
}
