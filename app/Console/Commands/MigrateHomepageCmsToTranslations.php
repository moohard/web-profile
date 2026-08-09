<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Award;
use App\Models\HomepageLink;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use App\Models\Language;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('homepage:migrate-cms-translations')]
#[Description('Salin teks CMS homepage ke tabel translations untuk bahasa default (id)')]
class MigrateHomepageCmsToTranslations extends Command
{
    public function handle(): int
    {
        $languageId = Language::defaultModel()->id;

        HomepageLink::query()->each(function (HomepageLink $link) use ($languageId): void {
            $link->translations()->updateOrCreate(
                ['language_id' => $languageId],
                [
                    'title' => $link->title,
                    'description' => $link->description,
                    'cta_label' => $link->cta_label,
                ],
            );
        });

        Award::query()->each(function (Award $award) use ($languageId): void {
            $award->translations()->updateOrCreate(
                ['language_id' => $languageId],
                ['title' => $award->title, 'description' => $award->description],
            );
        });

        Innovation::query()->each(function (Innovation $item) use ($languageId): void {
            $item->translations()->updateOrCreate(
                ['language_id' => $languageId],
                ['title' => $item->title],
            );
        });

        IntegrityZone::query()->each(function (IntegrityZone $zone) use ($languageId): void {
            $zone->translations()->updateOrCreate(
                ['language_id' => $languageId],
                ['title' => $zone->title],
            );
        });

        $this->info('CMS homepage teks disalin ke tabel translations (id).');

        return self::SUCCESS;
    }
}
