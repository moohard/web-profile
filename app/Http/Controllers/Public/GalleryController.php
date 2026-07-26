<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Gallery;
use App\Models\GalleryImage;
use App\Models\Language;
use App\Support\LocaleUrl;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Inertia\Inertia;
use Inertia\Response;

class GalleryController extends Controller
{
    /** Segment path publik untuk galeri. */
    public const SEGMENT = 'galeri';

    public function index(): Response
    {
        $langId = Language::current()->id;
        $locale = app()->getLocale();

        $galleries = Gallery::query()
            ->where('is_active', true)
            ->with(['translations' => fn ($query) => $query->where('language_id', $langId), 'images'])
            ->orderByDesc('id')
            ->get()
            ->map(function (Gallery $gallery) use ($locale): array {
                $translation = $gallery->translations->first();

                return [
                    'id' => $gallery->id,
                    'slug' => $gallery->slug,
                    'title' => $translation->title ?? $gallery->slug,
                    'description' => $translation->description ?? null,
                    'url' => LocaleUrl::for($locale, '/'.self::SEGMENT.'/'.$gallery->slug),
                    'cover' => $gallery->images->first()?->path,
                    'imageCount' => $gallery->images->count(),
                ];
            })
            ->values()
            ->all();

        $localeLinks = PublicLocaleLinks::path('/'.self::SEGMENT);

        return Inertia::render('public/gallery-archive', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => PublicLayoutProps::region(),
                'galleries' => $galleries,
                'seo' => SeoProps::for(
                    title: 'Galeri',
                    description: 'Dokumentasi kegiatan dan foto layanan.',
                    canonical: url()->current(),
                    hreflang: SeoProps::withXDefault(PublicLocaleLinks::hreflang($localeLinks)),
                    ogType: 'website',
                ),
            ],
        ));
    }

    public function show(Gallery $gallery): Response
    {
        $langId = Language::current()->id;
        $gallery->load([
            'translations' => fn ($query) => $query->where('language_id', $langId),
            'images.translations' => fn ($query) => $query->where('language_id', $langId),
        ]);

        $translation = $gallery->translations->first();
        $title = $translation->title ?? $gallery->slug;
        $description = $translation->description ?? null;

        $images = $gallery->images
            ->map(fn (GalleryImage $image): array => [
                'id' => $image->id,
                'path' => $image->path,
                'caption' => $image->translations->first()->caption ?? null,
            ])
            ->values()
            ->all();

        $localeLinks = PublicLocaleLinks::path('/'.self::SEGMENT.'/'.$gallery->slug);

        return Inertia::render('public/gallery-show', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => PublicLayoutProps::region(),
                'gallery' => [
                    'slug' => $gallery->slug,
                    'title' => $title,
                    'description' => $description,
                    'images' => $images,
                ],
                'archiveUrl' => LocaleUrl::for(app()->getLocale(), '/'.self::SEGMENT),
                'seo' => SeoProps::for(
                    title: $title,
                    description: $description,
                    canonical: url()->current(),
                    hreflang: SeoProps::withXDefault(PublicLocaleLinks::hreflang($localeLinks)),
                    ogType: 'website',
                    ogImage: $images[0]['path'] ?? null,
                ),
                'jsonLd' => [
                    '@context' => 'https://schema.org',
                    '@type' => 'ImageGallery',
                    'name' => $title,
                    'description' => $description,
                    'image' => array_column($images, 'path'),
                ],
            ],
        ));
    }
}
