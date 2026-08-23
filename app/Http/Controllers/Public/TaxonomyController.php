<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Models\Tag;
use App\Support\LocaleUrl;
use App\Support\Posts\PostFeaturedImage;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Illuminate\Database\Eloquent\Builder;
use Inertia\Inertia;
use Inertia\Response;

class TaxonomyController extends Controller
{
    public const CATEGORY_SEGMENT = 'kategori';

    public const TAG_SEGMENT = 'tag';

    public function category(Category $category): Response
    {
        $langId = Language::current()->id;
        $name = $category->translations()->where('language_id', $langId)->value('name') ?? $category->slug;

        $posts = $this->postsQuery($langId)
            ->whereHas('post', fn ($query) => $query->where('category_id', $category->id))
            ->paginate(12)
            ->withQueryString()
            ->through(fn (PostTranslation $translation): array => $this->postData($translation));

        return $this->render(
            eyebrow: 'Kategori',
            name: $name,
            path: '/'.self::CATEGORY_SEGMENT.'/'.$category->slug,
            posts: $posts,
        );
    }

    public function tag(Tag $tag): Response
    {
        $langId = Language::current()->id;
        $name = $tag->translations()->where('language_id', $langId)->value('name') ?? $tag->slug;

        $posts = $this->postsQuery($langId)
            ->whereHas('post.tags', fn ($query) => $query->where('tags.id', $tag->id))
            ->paginate(12)
            ->withQueryString()
            ->through(fn (PostTranslation $translation): array => $this->postData($translation));

        return $this->render(
            eyebrow: 'Tag',
            name: $name,
            path: '/'.self::TAG_SEGMENT.'/'.$tag->slug,
            posts: $posts,
        );
    }

    /**
     * @return Builder<PostTranslation>
     */
    private function postsQuery(int $langId)
    {
        return PostTranslation::query()
            ->with(['post.type', 'post.category.translations', 'post.media'])
            ->where('language_id', $langId)
            ->published()
            ->orderByDesc('published_at');
    }

    /**
     * @return array<string, mixed>
     */
    private function postData(PostTranslation $translation): array
    {
        $post = $translation->post;
        $langId = Language::current()->id;
        $category = $post->category;
        $categoryName = $category === null
            ? null
            : ($category->translations->firstWhere('language_id', $langId)->name ?? $category->slug);

        return [
            'id' => $translation->id,
            'title' => $translation->title,
            'url' => LocaleUrl::for(
                app()->getLocale(),
                '/'.$post->type->slug.'/'.$translation->slug,
            ),
            'excerpt' => excerpt($translation->body),
            'featured' => PostFeaturedImage::from($post->getFirstMedia('featured'), $translation->body),
            'published_at' => $translation->published_at?->toIso8601String(),
            'category' => $category === null ? null : [
                'id' => $category->id,
                'name' => $categoryName,
                'url' => LocaleUrl::for(app()->getLocale(), '/'.self::CATEGORY_SEGMENT.'/'.$category->slug),
            ],
        ];
    }

    private function render(string $eyebrow, string $name, string $path, mixed $posts): Response
    {
        $localeLinks = PublicLocaleLinks::path($path);

        return Inertia::render('public/taxonomy-archive', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => PublicLayoutProps::region(),
                'taxonomy' => ['eyebrow' => $eyebrow, 'name' => $name],
                'posts' => $posts,
                'seo' => SeoProps::for(
                    title: $eyebrow.': '.$name,
                    description: 'Kumpulan konten dengan '.mb_strtolower($eyebrow).' '.$name.'.',
                    canonical: url()->current(),
                    hreflang: SeoProps::withXDefault(PublicLocaleLinks::hreflang($localeLinks)),
                    ogType: 'website',
                ),
            ],
        ));
    }
}
