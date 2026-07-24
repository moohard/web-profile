<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Award;
use App\Models\ContentType;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Settings\SiteSettings;
use App\Support\LocaleUrl;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * Halaman beranda publik: daftar post terbaru untuk locale aktif.
     */
    public function index(): Response
    {
        $langId = Language::current()->id;

        $latest = PostTranslation::query()
            ->with('post.type')
            ->where('language_id', $langId)
            // Post yang sudah di-trash (SoftDeletes) harus dikecualikan; tanpa whereHas('post')
            // relasi post bisa null (global scope) dan $t->post->type di bawah akan error.
            ->whereHas('post')
            ->published()
            ->orderByDesc('published_at')
            ->limit(5)
            ->get();

        $jsonLd = [
            '@context' => 'https://schema.org',
            '@graph' => [
                [
                    '@type' => 'Organization',
                    'name' => config('app.name'),
                    'url' => url('/'),
                ],
                [
                    '@type' => 'WebSite',
                    'name' => config('app.name'),
                    'url' => url('/'),
                    'potentialAction' => [
                        '@type' => 'SearchAction',
                        'target' => url('/search?q={query}'),
                        'query-input' => 'required name=query',
                    ],
                ],
            ],
        ];

        $latestPosts = $latest->map(fn (PostTranslation $t) => [
            'id' => $t->id,
            'title' => $t->title,
            'url' => LocaleUrl::for(app()->getLocale(), '/'.$t->post->type->slug.'/'.$t->slug),
        ])->values()->all();

        $localeLinks = PublicLocaleLinks::home();
        $site = app(SiteSettings::class);
        $region = PublicLayoutProps::region();
        $region['hero'] = [
            'enabled' => (bool) $site->hero_enabled,
            'mediaType' => $site->hero_media_type,
            'image' => $site->hero_media_path,
            'heading' => $site->hero_heading,
            'subheading' => $site->hero_subheading,
            'ctaText' => $site->hero_cta_text,
            'ctaLink' => $site->hero_cta_link,
        ];
        $region['sidebar'] = ['enabled' => false];

        $announcements = $this->sectionPosts(
            ContentType::query()->where('slug', 'pengumuman')->first(),
            $langId,
        );
        $panggilanSidang = $this->sectionPosts(
            ContentType::query()->where('slug', 'panggilan-sidang')->first(),
            $langId,
        );

        return Inertia::render('public/home', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => $region,
                'latestPosts' => $latestPosts,
                'stats' => [
                    'perkaraMasuk' => $site->stats_perkara_masuk,
                    'perkaraPutus' => $site->stats_perkara_putus,
                    'sidangHariIni' => $site->stats_sidang_hari_ini,
                    'kunjunganWebsite' => $site->stats_kunjungan,
                ],
                'awards' => Award::query()
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get(['id', 'title', 'description', 'image_path', 'year', 'link', 'sort_order'])
                    ->map(fn (Award $award) => [
                        'id' => $award->id,
                        'title' => $award->title,
                        'description' => $award->description,
                        'image_path' => $award->image_path,
                        'year' => $award->year,
                        'link' => $award->link,
                        'sort_order' => $award->sort_order,
                    ])
                    ->values()
                    ->all(),
                'innovations' => Innovation::query()
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get(['id', 'title', 'icon', 'link', 'sort_order'])
                    ->map(fn (Innovation $innovation) => [
                        'id' => $innovation->id,
                        'title' => $innovation->title,
                        'icon' => $innovation->icon,
                        'link' => $innovation->link,
                        'sort_order' => $innovation->sort_order,
                    ])
                    ->values()
                    ->all(),
                'integrityZones' => IntegrityZone::query()
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get(['id', 'title', 'image_path', 'link', 'sort_order'])
                    ->map(fn (IntegrityZone $integrityZone) => [
                        'id' => $integrityZone->id,
                        'title' => $integrityZone->title,
                        'image_path' => $integrityZone->image_path,
                        'link' => $integrityZone->link,
                        'sort_order' => $integrityZone->sort_order,
                    ])
                    ->values()
                    ->all(),
                'announcements' => $announcements,
                'panggilanSidang' => $panggilanSidang,
                'seo' => SeoProps::for(
                    title: 'Beranda',
                    description: null,
                    canonical: url()->current(),
                    hreflang: SeoProps::withXDefault(PublicLocaleLinks::hreflang($localeLinks)),
                ),
                'jsonLd' => $jsonLd,
            ],
        ));
    }

    /**
     * Mengambil post terbit untuk section yang ContentType-nya tersedia.
     *
     * @return array<int, array{id: int, title: string, url: string, published_at: ?string}>
     */
    private function sectionPosts(?ContentType $contentType, int $languageId): array
    {
        if ($contentType === null) {
            return [];
        }

        return PostTranslation::query()
            ->with('post')
            ->where('language_id', $languageId)
            ->whereHas('post', fn ($query) => $query->where('type_id', $contentType->id))
            ->published()
            ->orderByDesc('published_at')
            ->limit(5)
            ->get()
            ->map(fn (PostTranslation $translation) => [
                'id' => $translation->id,
                'title' => $translation->title,
                'url' => LocaleUrl::for(app()->getLocale(), '/'.$contentType->slug.'/'.$translation->slug),
                'published_at' => $translation->published_at?->toAtomString(),
            ])
            ->values()
            ->all();
    }
}
