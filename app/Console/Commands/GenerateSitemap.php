<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\PostStatus;
use App\Http\Controllers\Public\GalleryController;
use App\Http\Controllers\Public\TaxonomyController;
use App\Models\Category;
use App\Models\ContentType;
use App\Models\Gallery;
use App\Models\Language;
use App\Models\PageTranslation;
use App\Models\PostTranslation;
use App\Models\Tag;
use App\Support\LocaleUrl;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Spatie\Sitemap\Sitemap;
use Spatie\Sitemap\Tags\Url;

class GenerateSitemap extends Command
{
    protected $signature = 'sitemap:generate';

    protected $description = 'Generate sitemap.xml untuk semua konten published per locale.';

    public function handle(): int
    {
        $sitemap = Sitemap::create();
        $activeLanguages = Language::active()->get(['id', 'code']);

        // Home per locale
        $this->addStaticPath($sitemap, '/', $activeLanguages, Url::CHANGE_FREQUENCY_DAILY);

        // Peta situs manual per locale
        $this->addStaticPath($sitemap, '/peta-situs', $activeLanguages, Url::CHANGE_FREQUENCY_MONTHLY);

        // Galeri: arsip + tiap galeri aktif
        $this->addStaticPath($sitemap, '/'.GalleryController::SEGMENT, $activeLanguages, Url::CHANGE_FREQUENCY_WEEKLY);

        Gallery::query()->where('is_active', true)->each(function (Gallery $gallery) use ($sitemap, $activeLanguages): void {
            $this->addStaticPath(
                $sitemap,
                '/'.GalleryController::SEGMENT.'/'.$gallery->slug,
                $activeLanguages,
                Url::CHANGE_FREQUENCY_MONTHLY,
            );
        });

        // Arsip kategori & tag
        Category::query()->each(function (Category $category) use ($sitemap, $activeLanguages): void {
            $this->addStaticPath(
                $sitemap,
                '/'.TaxonomyController::CATEGORY_SEGMENT.'/'.$category->slug,
                $activeLanguages,
                Url::CHANGE_FREQUENCY_WEEKLY,
            );
        });

        Tag::query()->each(function (Tag $tag) use ($sitemap, $activeLanguages): void {
            $this->addStaticPath(
                $sitemap,
                '/'.TaxonomyController::TAG_SEGMENT.'/'.$tag->slug,
                $activeLanguages,
                Url::CHANGE_FREQUENCY_WEEKLY,
            );
        });

        // Posts: archive + single per type & locale
        $types = ContentType::query()->where('is_active', true)->get();
        foreach ($types as $type) {
            $this->addStaticPath($sitemap, '/'.$type->slug, $activeLanguages);

            foreach ($activeLanguages as $language) {
                PostTranslation::query()
                    ->where('language_id', $language->id)
                    ->where('status', PostStatus::Published->value)
                    ->whereHas('post', fn ($q) => $q->where('type_id', $type->id))
                    ->each(function (PostTranslation $tr) use ($language, $type, $sitemap): void {
                        $url = url(LocaleUrl::for(
                            $language->code,
                            "/{$type->slug}/{$tr->slug}",
                        ));
                        $sitemap->add(
                            Url::create($url)->setLastModificationDate($tr->updated_at)
                        );
                    });
            }
        }

        // Custom pages published
        PageTranslation::query()
            ->where('status', PostStatus::Published->value)
            ->whereHas('page')
            ->whereHas('language', fn ($query) => $query->where('is_active', true))
            ->with('language:id,code')
            ->each(function (PageTranslation $pt) use ($sitemap): void {
                $locale = $pt->language->code;
                $url = url(LocaleUrl::for($locale, "/{$pt->slug}"));
                $sitemap->add(
                    Url::create($url)->setLastModificationDate($pt->updated_at)
                );
            });

        $sitemap->writeToFile(public_path('sitemap.xml'));
        $this->writeRobots();
        $this->info('Sitemap generated.');

        return self::SUCCESS;
    }

    /**
     * Tambahkan path yang identik di semua locale, lengkap dengan
     * xhtml:link alternate antar-bahasa (sinyal hreflang untuk mesin pencari).
     *
     * @param  Collection<int, Language>  $languages
     */
    private function addStaticPath(Sitemap $sitemap, string $path, $languages, ?string $changeFrequency = null): void
    {
        foreach ($languages as $language) {
            $url = Url::create(url(LocaleUrl::for($language->code, $path)));

            if ($changeFrequency !== null) {
                $url->setChangeFrequency($changeFrequency);
            }

            foreach ($languages as $alternate) {
                if ($alternate->code === $language->code) {
                    continue;
                }

                $url->addAlternate(url(LocaleUrl::for($alternate->code, $path)), $alternate->code);
            }

            $sitemap->add($url);
        }
    }

    /** robots.txt selalu menunjuk sitemap pada domain aktif. */
    private function writeRobots(): void
    {
        $lines = [
            'User-agent: *',
            'Allow: /',
            'Disallow: /admin',
            'Disallow: /login',
            'Disallow: /pencarian',
            '',
            'Sitemap: '.url('/sitemap.xml'),
            '',
        ];

        file_put_contents(public_path('robots.txt'), implode(PHP_EOL, $lines));
    }
}
