<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\MediaLibraryItem;
use App\Services\Media\MediaUsageFinder;
use Illuminate\Console\Command;

class PruneOrphanMediaCommand extends Command
{
    protected $signature = 'media:prune-orphans
        {--days=7 : Umur minimum (hari) upload sementara sebelum dibersihkan}
        {--dry-run : Tampilkan jumlah berkas yatim tanpa menghapus}';

    protected $description = 'Bersihkan berkas media sementara dari editor yang tidak jadi digunakan melewati batas hari.';

    public function handle(MediaUsageFinder $usageFinder): int
    {
        $days = max(1, (int) $this->option('days'));
        $dryRun = (bool) $this->option('dry-run');
        $cutoff = now()->subDays($days);

        $candidates = MediaLibraryItem::query()
            ->with('media')
            ->where('is_temporary', true)
            ->where('created_at', '<=', $cutoff)
            ->get();

        $allMedia = $candidates->flatMap(fn (MediaLibraryItem $item) => $item->media)->values();
        $usageMap = $usageFinder->mapFor($allMedia);

        $deletedCount = 0;

        foreach ($candidates as $item) {
            $isReferenced = $item->media->contains(
                fn ($media): bool => count($usageMap[$media->id] ?? []) > 0,
            );

            if ($isReferenced) {
                // Promosikan menjadi item pustaka permanen karena nyata dipakai konten.
                if (! $dryRun) {
                    $item->update(['is_temporary' => false]);
                }

                continue;
            }

            $deletedCount += max(1, $item->media->count());

            if (! $dryRun) {
                $item->clearMediaCollection('library');
                $item->clearMediaCollection('documents');
                $item->delete();
            }
        }

        $actionLabel = $dryRun ? 'ditemukan (dry-run)' : 'dibersihkan';
        $this->info("Media sementara yatim {$actionLabel}: {$deletedCount}");

        return self::SUCCESS;
    }
}
