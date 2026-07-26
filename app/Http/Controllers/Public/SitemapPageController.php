<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\ContentType;
use App\Models\HomepageLink;
use App\Models\Language;
use App\Models\PageTranslation;
use App\Support\LocaleUrl;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Inertia\Inertia;
use Inertia\Response;

class SitemapPageController extends Controller
{
    /**
     * Halaman "Peta Situs": seluruh tautan penting dalam satu tampilan.
     */
    public function index(): Response
    {
        $langId = Language::current()->id;
        $locale = app()->getLocale();
        $localeLinks = PublicLocaleLinks::home();

        $pages = PageTranslation::query()
            ->where('language_id', $langId)
            ->where('status', 'Published')
            ->whereHas('page')
            ->orderBy('title')
            ->get()
            ->map(fn (PageTranslation $translation): array => [
                'label' => $translation->title,
                'url' => LocaleUrl::for($locale, '/'.$translation->slug),
            ])
            ->values()
            ->all();

        $archives = ContentType::query()
            ->with(['translations' => fn ($query) => $query->where('language_id', $langId)])
            ->orderBy('slug')
            ->get()
            ->map(fn (ContentType $type): array => [
                'label' => $type->translations->first()->name ?? $type->slug,
                'url' => LocaleUrl::for($locale, '/'.$type->slug),
            ])
            ->values()
            ->all();

        $archives[] = [
            'label' => 'Galeri',
            'url' => LocaleUrl::for($locale, '/'.GalleryController::SEGMENT),
        ];

        $services = HomepageLink::query()
            ->activeGroup('quick_access')
            ->get()
            ->map(fn (HomepageLink $link): array => [
                'label' => $link->title,
                'url' => $link->url ?? '#',
            ])
            ->values()
            ->all();

        return Inertia::render('public/sitemap', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => PublicLayoutProps::region(),
                'pages' => $pages,
                'archives' => $archives,
                'services' => $services,
                'seo' => SeoProps::for(
                    title: 'Peta Situs',
                    description: 'Daftar lengkap halaman, layanan, dan informasi yang tersedia di situs Pengadilan Agama Penajam.',
                    canonical: url()->current(),
                ),
            ],
        ));
    }
}
