<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Award;
use App\Models\ContentType;
use App\Models\HomepageLink;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Settings\SiteSettings;
use App\Support\LocaleUrl;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * Halaman beranda publik portal (section layanan + konten dinamis).
     */
    public function index(): Response
    {
        $langId = Language::current()->id;

        $content = Cache::remember(
            "public_home.{$langId}",
            now()->addMinutes(15),
            fn (): array => $this->contentPayload($langId),
        );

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
            'address' => $site->address,
        ];
        $region['sidebar'] = ['enabled' => false];

        $decodedHours = json_decode($site->service_hours_json, true);
        $serviceHours = is_array($decodedHours) && $decodedHours !== []
            ? collect($decodedHours)
                ->map(function (mixed $row): array {
                    $row = is_array($row) ? $row : [];
                    $hours = (string) ($row['hours'] ?? '');
                    $closed = strcasecmp($hours, 'Tutup') === 0;

                    return [
                        'label' => (string) ($row['label'] ?? ''),
                        'hours' => $hours,
                        'note' => isset($row['note']) ? (string) $row['note'] : null,
                        'closed' => $closed,
                    ];
                })
                ->values()
                ->all()
            : [
                [
                    'label' => 'Senin – Kamis',
                    'hours' => '08.00 – 16.30',
                    'note' => 'Istirahat 12.00–13.00',
                    'closed' => false,
                ],
                [
                    'label' => 'Jumat',
                    'hours' => '08.00 – 16.30',
                    'note' => 'Istirahat 11.30–13.00',
                    'closed' => false,
                ],
                [
                    'label' => 'Sabtu – Minggu',
                    'hours' => 'Tutup',
                    'closed' => true,
                ],
            ];

        $region['hero']['weekdayHours'] = collect($serviceHours)
            ->first(fn (array $row): bool => $row['closed'] === false)['hours'] ?? null;

        $decodedMarquee = json_decode($site->marquee_items_json, true);
        $marqueeItems = is_array($decodedMarquee)
            ? collect($decodedMarquee)
                ->map(fn (mixed $row): string => trim((string) $row))
                ->filter(fn (string $row): bool => $row !== '')
                ->values()
                ->all()
            : [];

        $decodedSectionTexts = json_decode($site->homepage_section_texts_json, true);
        $sectionTexts = is_array($decodedSectionTexts)
            ? collect($decodedSectionTexts)
                ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']))
                ->keyBy(fn (array $row): string => (string) $row['key'])
                ->map(fn (array $row): array => [
                    'eyebrow' => $row['eyebrow'] ?? null,
                    'title' => $row['title'] ?? null,
                    'subtitle' => $row['subtitle'] ?? null,
                ])
                ->all()
            : [];

        return Inertia::render('public/home', array_merge(
            PublicLayoutProps::base($localeLinks),
            [
                'region' => $region,
                'latestPosts' => $content['latestPosts'],
                'stats' => [
                    'perkaraMasuk' => $site->stats_perkara_masuk,
                    'perkaraPutus' => $site->stats_perkara_putus,
                    'sidangHariIni' => $site->stats_sidang_hari_ini,
                    'kunjunganWebsite' => $site->stats_kunjungan,
                ],
                'awards' => $content['awards'],
                'innovations' => $content['innovations'],
                'integrityZones' => $content['integrityZones'],
                'announcements' => $content['announcements'],
                'panggilanSidang' => $content['panggilanSidang'],
                'agenda' => $content['agenda'],
                'documents' => $content['documents'],
                'liveInfo' => $content['liveInfo'],
                'quickAccess' => $content['quickAccess'],
                'marqueeItems' => $marqueeItems,
                'sectionTexts' => $sectionTexts,
                'serviceHours' => $serviceHours,
                'serviceHoursNote' => $site->service_hours_note,
                'survey' => [
                    'skm' => $site->survey_skm,
                    'spak' => $site->survey_spak,
                    'spkp' => $site->survey_spkp,
                    'respondents' => $site->survey_respondents,
                    'period' => $site->survey_period,
                    'url' => $site->survey_url,
                ],
                'direktoriPutusanUrl' => $site->direktori_putusan_url
                    ?? config('homepage.direktori_putusan_url'),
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
     * Konten editorial homepage yang aman di-cache dan selalu diinvalidasi
     * bersama layout publik setelah perubahan CMS.
     *
     * @return array<string, mixed>
     */
    private function contentPayload(int $langId): array
    {
        $latestPosts = PostTranslation::query()
            ->with('post.type')
            ->where('language_id', $langId)
            ->whereHas('post')
            ->published()
            ->orderByDesc('published_at')
            ->limit(6)
            ->get()
            ->map(fn (PostTranslation $translation): array => [
                'id' => $translation->id,
                'title' => $translation->title,
                'url' => LocaleUrl::for(app()->getLocale(), '/'.$translation->post->type->slug.'/'.$translation->slug),
                'excerpt' => $this->excerptFromBody($translation->body),
                'published_at' => $translation->published_at?->toAtomString(),
                'featured' => null,
            ])
            ->values()
            ->all();

        $contentTypes = ContentType::query()
            ->whereIn('slug', ['pengumuman', 'panggilan-sidang', 'agenda'])
            ->get()
            ->keyBy('slug');

        $links = HomepageLink::query()
            ->whereIn('group', ['document', 'live_info', 'quick_access'])
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->groupBy('group');

        return [
            'latestPosts' => $latestPosts,
            'announcements' => $this->sectionPosts($contentTypes->get('pengumuman'), $langId),
            'panggilanSidang' => $this->sectionPosts($contentTypes->get('panggilan-sidang'), $langId),
            'agenda' => $this->sectionPosts($contentTypes->get('agenda'), $langId),
            'awards' => Award::query()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'title', 'description', 'image_path', 'year', 'link', 'sort_order'])
                ->toArray(),
            'innovations' => Innovation::query()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'title', 'icon', 'link', 'sort_order'])
                ->toArray(),
            'integrityZones' => IntegrityZone::query()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'title', 'image_path', 'link', 'sort_order'])
                ->toArray(),
            'documents' => $links->get('document', collect())
                ->map(fn (HomepageLink $link): array => [
                    'title' => $link->title,
                    'description' => $link->description,
                    'url' => $link->url ?? '#',
                ])->values()->all(),
            'liveInfo' => $links->get('live_info', collect())
                ->map(fn (HomepageLink $link): array => [
                    'title' => $link->title,
                    'description' => (string) $link->description,
                    'url' => $link->url ?? '#',
                    'badge' => $link->badge,
                    'accent' => $link->accent ?? 'green',
                ])->values()->all(),
            'quickAccess' => $links->get('quick_access', collect())
                ->map(fn (HomepageLink $link): array => [
                    'label' => $link->title,
                    'description' => (string) $link->description,
                    'href' => $link->url ?? '#',
                    'icon' => $link->icon ?? 'Sparkles',
                    'external' => $link->is_external,
                    'cta' => $link->cta_label ?? 'Buka layanan',
                    'accent' => $link->accent ?? 'green',
                    'tier' => $link->tier ?? 'secondary',
                ])->values()->all(),
        ];
    }

    /**
     * Mengambil post terbit untuk section yang ContentType-nya tersedia.
     *
     * @return array<int, array{id: int, title: string, url: string, published_at: ?string, excerpt: ?string}>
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
            ->limit(8)
            ->get()
            ->map(fn (PostTranslation $translation) => [
                'id' => $translation->id,
                'title' => $translation->title,
                'url' => LocaleUrl::for(app()->getLocale(), '/'.$contentType->slug.'/'.$translation->slug),
                'published_at' => $translation->published_at?->toAtomString(),
                'excerpt' => $this->excerptFromBody($translation->body),
            ])
            ->values()
            ->all();
    }

    /**
     * Cuplikan teks dari body HTML untuk kartu berita.
     */
    private function excerptFromBody(?string $body, int $limit = 160): ?string
    {
        if ($body === null || trim($body) === '') {
            return null;
        }

        $plain = trim(preg_replace('/\s+/u', ' ', strip_tags($body)) ?? '');

        if ($plain === '') {
            return null;
        }

        if (mb_strlen($plain) <= $limit) {
            return $plain;
        }

        return rtrim(mb_substr($plain, 0, $limit - 1)).'…';
    }
}
