<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Enums\PostStatus;
use App\Http\Controllers\Controller;
use App\Models\Language;
use App\Models\PostTranslation;
use App\Settings\SiteSettings;
use App\Support\LocaleUrl;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class FeedController extends Controller
{
    /**
     * Feed RSS 2.0 berisi konten terbaru (berita, pengumuman, artikel, agenda).
     */
    public function index(): Response
    {
        $locale = app()->getLocale();
        $langId = Language::current()->id;

        $xml = Cache::remember(
            "feed.rss.{$locale}",
            now()->addMinutes(15),
            fn (): string => $this->build($langId, $locale),
        );

        return response($xml, 200, [
            'Content-Type' => 'application/rss+xml; charset=UTF-8',
        ]);
    }

    private function build(int $langId, string $locale): string
    {
        $site = app(SiteSettings::class);
        $siteName = $site->site_name ?: config('app.name');

        $items = PostTranslation::query()
            ->with('post.type')
            ->where('language_id', $langId)
            ->where('status', PostStatus::Published->value)
            ->whereHas('post')
            ->orderByDesc('published_at')
            ->limit(30)
            ->get()
            ->map(function (PostTranslation $translation) use ($locale): string {
                $link = url(LocaleUrl::for(
                    $locale,
                    '/'.$translation->post->type->slug.'/'.$translation->slug,
                ));

                return implode('', [
                    '<item>',
                    '<title>'.e($translation->title).'</title>',
                    '<link>'.e($link).'</link>',
                    '<guid isPermaLink="true">'.e($link).'</guid>',
                    '<category>'.e($translation->post->type->slug).'</category>',
                    '<pubDate>'.($translation->published_at?->toRfc2822String() ?? now()->toRfc2822String()).'</pubDate>',
                    '<description>'.e(excerpt($translation->body)).'</description>',
                    '</item>',
                ]);
            })
            ->implode('');

        return '<?xml version="1.0" encoding="UTF-8"?>'
            .'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">'
            .'<channel>'
            .'<title>'.e($siteName).'</title>'
            .'<link>'.e(url(LocaleUrl::for($locale, '/'))).'</link>'
            .'<description>'.e('Kabar, pengumuman, dan agenda resmi '.$siteName.'.').'</description>'
            .'<language>'.e($locale).'</language>'
            .'<lastBuildDate>'.now()->toRfc2822String().'</lastBuildDate>'
            .'<atom:link href="'.e(url('/feed')).'" rel="self" type="application/rss+xml" />'
            .$items
            .'</channel></rss>';
    }
}
