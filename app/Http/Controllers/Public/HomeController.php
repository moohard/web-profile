<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Award;
use App\Models\ContentType;
use App\Models\HomepageLink;
use App\Models\HomepageLinkTranslation;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Settings\SiteSettings;
use App\Support\LocaleUrl;
use App\Support\PublicLayoutProps;
use App\Support\PublicLocaleLinks;
use App\Support\Seo\SeoProps;
use App\Support\ServiceHoursParser;
use App\Support\SettingTranslationKeys;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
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
                ['@type' => 'Organization', 'name' => config('app.name'), 'url' => url('/')],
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
            'heading' => setting_translated(SettingTranslationKeys::HERO_HEADING),
            'subheading' => setting_translated(SettingTranslationKeys::HERO_SUBHEADING),
            'ctaText' => setting_translated(SettingTranslationKeys::HERO_CTA_TEXT),
            'ctaLink' => $site->hero_cta_link,
            'address' => $site->address,
        ];
        $region['sidebar'] = ['enabled' => false];

        $serviceHours = ServiceHoursParser::normalize(
            setting_translated_json(SettingTranslationKeys::SERVICE_HOURS),
        );

        if ($serviceHours === []) {
            $serviceHours = ServiceHoursParser::normalize([
                ['label' => 'Senin – Kamis', 'hours' => '08.00 – 16.30', 'note' => 'Istirahat 12.00–13.00', 'closed' => false],
                ['label' => 'Jumat', 'hours' => '08.00 – 16.30', 'note' => 'Istirahat 11.30–13.00', 'closed' => false],
                ['label' => 'Sabtu – Minggu', 'hours' => 'Tutup', 'closed' => true],
            ]);
        }

        $region['hero']['weekdayHours'] = collect($serviceHours)
            ->first(fn (array $row): bool => $row['closed'] === false)['hours'] ?? null;

        $marqueeItems = collect(setting_translated_json(SettingTranslationKeys::MARQUEE_ITEMS) ?? [])
            ->map(fn (mixed $row): string => trim((string) $row))
            ->filter(fn (string $row): bool => $row !== '')
            ->values()
            ->all();

        $sectionTexts = collect(setting_translated_json(SettingTranslationKeys::HOMEPAGE_SECTION_TEXTS) ?? [])
            ->filter(fn (mixed $row): bool => is_array($row) && isset($row['key']))
            ->keyBy(fn (array $row): string => (string) $row['key'])
            ->map(fn (array $row): array => [
                'eyebrow' => $row['eyebrow'] ?? null,
                'title' => $row['title'] ?? null,
                'subtitle' => $row['subtitle'] ?? null,
            ])
            ->all();

        $homeSeoTitle = setting_translated(SettingTranslationKeys::HOME_SEO_TITLE) ?? 'Beranda';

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
                'serviceHoursNote' => setting_translated(SettingTranslationKeys::SERVICE_HOURS_NOTE),
                'survey' => [
                    'skm' => $site->survey_skm,
                    'spak' => $site->survey_spak,
                    'spkp' => $site->survey_spkp,
                    'respondents' => $site->survey_respondents,
                    'period' => $site->survey_period,
                    'url' => $site->survey_url,
                ],
                'ctaBanner' => [
                    'title' => setting_translated(SettingTranslationKeys::DIREKTORI_PUTUSAN_TITLE),
                    'description' => setting_translated(SettingTranslationKeys::DIREKTORI_PUTUSAN_DESCRIPTION),
                    'ctaLabel' => setting_translated(SettingTranslationKeys::DIREKTORI_PUTUSAN_CTA),
                    'href' => $site->direktori_putusan_url ?? config('homepage.direktori_putusan_url'),
                ],
                'direktoriPutusanUrl' => $site->direktori_putusan_url ?? config('homepage.direktori_putusan_url'),
                'seo' => SeoProps::for(
                    title: $homeSeoTitle,
                    description: null,
                    canonical: url()->current(),
                    hreflang: SeoProps::withXDefault(PublicLocaleLinks::hreflang($localeLinks)),
                ),
                'jsonLd' => $jsonLd,
            ],
        ));
    }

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
            ->with(['translations' => fn ($q) => $q->where('language_id', $langId)])
            ->whereIn('group', ['document', 'live_info', 'quick_access'])
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->groupBy('group');

        $defaultCta = app()->getLocale() === 'en' ? 'Open service' : 'Buka layanan';

        return [
            'latestPosts' => $latestPosts,
            'announcements' => $this->sectionPosts($contentTypes->get('pengumuman'), $langId),
            'panggilanSidang' => $this->sectionPosts($contentTypes->get('panggilan-sidang'), $langId),
            'agenda' => $this->sectionPosts($contentTypes->get('agenda'), $langId),
            'awards' => Award::query()
                ->with(['translations' => fn ($q) => $q->where('language_id', $langId)])
                ->orderBy('sort_order')->orderBy('id')->get()
                ->map(fn (Award $award): array => [
                    'id' => $award->id,
                    'title' => $award->translations->first()?->title ?? $award->title,
                    'description' => $award->translations->first()?->description ?? $award->description,
                    'image_path' => $award->image_path,
                    'year' => $award->year,
                    'link' => $award->link,
                    'sort_order' => $award->sort_order,
                ])->values()->all(),
            'innovations' => Innovation::query()
                ->with(['translations' => fn ($q) => $q->where('language_id', $langId)])
                ->orderBy('sort_order')->orderBy('id')->get()
                ->map(fn (Innovation $item): array => [
                    'id' => $item->id,
                    'title' => $item->translations->first()?->title ?? $item->title,
                    'icon' => $item->icon,
                    'link' => $item->link,
                    'sort_order' => $item->sort_order,
                ])->values()->all(),
            'integrityZones' => IntegrityZone::query()
                ->with(['translations' => fn ($q) => $q->where('language_id', $langId)])
                ->orderBy('sort_order')->orderBy('id')->get()
                ->map(fn (IntegrityZone $zone): array => [
                    'id' => $zone->id,
                    'title' => $zone->translations->first()?->title ?? $zone->title,
                    'image_path' => $zone->image_path,
                    'link' => $zone->link,
                    'sort_order' => $zone->sort_order,
                ])->values()->all(),
            'documents' => $links->get('document', collect())
                ->map(function (HomepageLink $link): array {
                    $t = $link->translations->first();

                    return [
                        'title' => $t instanceof HomepageLinkTranslation ? $t->title : $link->title,
                        'description' => $t instanceof HomepageLinkTranslation ? (string) ($t->description ?? '') : (string) $link->description,
                        'url' => $link->url ?? '#',
                    ];
                })->values()->all(),
            'liveInfo' => $links->get('live_info', collect())
                ->map(function (HomepageLink $link): array {
                    $t = $link->translations->first();

                    return [
                        'title' => $t instanceof HomepageLinkTranslation ? $t->title : $link->title,
                        'description' => $t instanceof HomepageLinkTranslation ? (string) ($t->description ?? '') : (string) $link->description,
                        'url' => $link->url ?? '#',
                        'badge' => $link->badge,
                        'accent' => $link->accent ?? 'green',
                    ];
                })->values()->all(),
            'quickAccess' => $links->get('quick_access', collect())
                ->map(function (HomepageLink $link) use ($defaultCta): array {
                    $t = $link->translations->first();

                    return [
                        'label' => $t instanceof HomepageLinkTranslation ? $t->title : $link->title,
                        'description' => $t instanceof HomepageLinkTranslation ? (string) ($t->description ?? '') : (string) $link->description,
                        'href' => $link->url ?? '#',
                        'icon' => $link->icon ?? 'Sparkles',
                        'external' => $link->is_external,
                        'cta' => ($t instanceof HomepageLinkTranslation ? $t->cta_label : null) ?? $link->cta_label ?? $defaultCta,
                        'accent' => $link->accent ?? 'green',
                        'tier' => $link->tier ?? 'secondary',
                    ];
                })->values()->all(),
        ];
    }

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
