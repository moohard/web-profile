<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Language;
use App\Models\PageTranslation;
use App\Models\PostTranslation;
use App\Support\LocaleUrl;
use App\Support\Posts\PostFeaturedImage;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class SearchController extends Controller
{
    /**
     * Pencarian situs: berita/artikel/pengumuman + halaman statis.
     */
    public function index(Request $request): Response
    {
        $query = trim((string) $request->query('q', ''));
        $langId = Language::current()->id;
        $locale = app()->getLocale();
        $results = [];

        if ($query !== '') {
            $version = Cache::rememberForever('public_search.version', fn (): int => 1);
            $cacheKey = 'public_search.'.$version.'.'.$langId.'.'.hash('sha256', mb_strtolower($query));

            $results = Cache::remember(
                $cacheKey,
                now()->addMinutes(10),
                fn (): array => $this->resultsFor($query, $langId, $locale),
            );
        }

        $localeLinks = PublicLocaleLinks::home();

        return Inertia::render('public/search', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => PublicLayoutProps::region(),
                'query' => $query,
                'results' => $results,
                'seo' => SeoProps::for(
                    title: $query !== '' ? 'Pencarian: '.$query : 'Pencarian',
                    description: 'Pencarian informasi, berita, dan halaman layanan.',
                    canonical: url()->current(),
                ),
            ],
        ));
    }

    /** @return list<array<string, mixed>> */
    private function resultsFor(string $query, int $langId, string $locale): array
    {
        $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $query).'%';

        $posts = PostTranslation::query()
            ->with(['post.type', 'post.media'])
            ->where('language_id', $langId)
            ->whereHas('post')
            ->published()
            ->where(fn ($builder) => $builder
                ->where('title', 'like', $like)
                ->orWhere('body', 'like', $like))
            ->orderByDesc('published_at')
            ->limit(30)
            ->get()
            ->map(fn (PostTranslation $translation): array => [
                'id' => 'post-'.$translation->id,
                'title' => $translation->title,
                'excerpt' => excerpt($translation->body),
                'url' => LocaleUrl::for($locale, '/'.$translation->post->type->slug.'/'.$translation->slug),
                'type' => $translation->post->type->slug,
                'published_at' => $translation->published_at?->toIso8601String(),
                'featured' => PostFeaturedImage::from($translation->post->getFirstMedia('featured'), $translation->body),
            ]);

        $pages = PageTranslation::query()
            ->where('language_id', $langId)
            ->where('status', 'Published')
            ->whereHas('page')
            ->where('title', 'like', $like)
            ->limit(15)
            ->get()
            ->map(fn (PageTranslation $translation): array => [
                'id' => 'page-'.$translation->id,
                'title' => $translation->title,
                'excerpt' => $translation->meta_description,
                'url' => LocaleUrl::for($locale, '/'.$translation->slug),
                'type' => 'halaman',
                'published_at' => null,
            ]);

        return array_values($pages->concat($posts)->all());
    }
}
