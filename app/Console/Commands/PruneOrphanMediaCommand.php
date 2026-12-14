<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\MediaLibraryItem;
use App\Services\Media\MediaUsageFinder;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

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
        $deletedCount = 0;

        MediaLibraryItem::query()
            ->with('media')
            ->where('is_temporary', true)
            ->where('created_at', '<=', $cutoff)
            ->chunkById(25, function (Collection $candidates) use ($usageFinder, $dryRun, &$deletedCount): void {
                $allMedia = $candidates
                    ->flatMap(fn (MediaLibraryItem $item) => $item->media)
                    ->values();

                if ($dryRun) {
                    $usageMap = $usageFinder->mapFor($allMedia);

                    foreach ($candidates as $item) {
                        $isReferencedAtScan = $item->media->contains(
                            fn ($media): bool => count($usageMap[$media->id] ?? []) > 0,
                        );

                        if (! $isReferencedAtScan) {
                            $deletedCount += max(1, $item->media->count());
                        }
                    }

                    return;
                }

                // Kandidat tunggal memakai jalur scan + recheck per-item;
                // batch >1 item langsung mengunci & memeriksa ulang seluruh
                // chunk dalam satu putaran `mapFor()` di dalam transaksi.
                if ($candidates->count() === 1) {
                    $usageFinder->mapFor($allMedia);
                    /** @var MediaLibraryItem $onlyItem */
                    $onlyItem = $candidates->first();
                    $deletedCount += $this->pruneItemIfStillOrphan($onlyItem, $usageFinder);

                    return;
                }

                $deletedCount += $this->pruneBatchIfStillOrphan($candidates, $usageFinder);
            });

        $actionLabel = $dryRun ? 'ditemukan (dry-run)' : 'dibersihkan';
        $this->info("Media sementara yatim {$actionLabel}: {$deletedCount}");

        return self::SUCCESS;
    }

    /**
     * Recheck referensi tepat sebelum menghapus, di dalam transaksi dengan
     * baris item + media terkunci. Item yang kini terpakai (termasuk hanya
     * di revisi atau konten di Sampah) dipromosikan menjadi permanen,
     * bukan dihapus. Mengembalikan jumlah berkas yang benar-benar dihapus.
     */
    private function pruneItemIfStillOrphan(MediaLibraryItem $item, MediaUsageFinder $usageFinder): int
    {
        return DB::transaction(function () use ($item, $usageFinder): int {
            // Kunci baris media lebih dulu (id ASC), baru media_library_items —
            // urutan kunci yang sama persis dengan MediaReferenceGuard dan
            // MediaController::destroy() agar tidak pernah deadlock.
            $mediaItems = Media::query()
                ->where('model_type', MediaLibraryItem::class)
                ->where('model_id', $item->id)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $lockedItem = MediaLibraryItem::query()
                ->whereKey($item->id)
                ->lockForUpdate()
                ->first();

            if (! $lockedItem instanceof MediaLibraryItem || ! $lockedItem->is_temporary) {
                return 0;
            }

            foreach ($mediaItems as $media) {
                if ($usageFinder->blockingUsagesFor($media) !== []) {
                    $lockedItem->update(['is_temporary' => false]);

                    return 0;
                }
            }

            $deletedCount = max(1, $mediaItems->count());

            foreach ($mediaItems as $media) {
                $media->delete();
            }

            $lockedItem->delete();

            return $deletedCount;
        });
    }

    /**
     * Kunci seluruh baris `media` (id ASC) lalu `media_library_items` (id ASC)
     * pada sub-batch ini, kemudian jalankan satu recheck `mapFor()` terkoordinasi
     * di bawah row lock sebelum mempromosikan atau menghapus.
     *
     * @param  Collection<int, MediaLibraryItem>  $candidates
     */
    private function pruneBatchIfStillOrphan(Collection $candidates, MediaUsageFinder $usageFinder): int
    {
        $itemIds = $candidates
            ->pluck('id')
            ->map(static fn ($id): int => (int) $id)
            ->sort()
            ->values()
            ->all();

        if ($itemIds === []) {
            return 0;
        }

        return DB::transaction(function () use ($itemIds, $usageFinder): int {
            $lockedMedia = Media::query()
                ->where('model_type', MediaLibraryItem::class)
                ->whereIn('model_id', $itemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $lockedItems = MediaLibraryItem::query()
                ->whereIn('id', $itemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $mediaByItemId = $lockedMedia->groupBy(static fn (Media $m): int => (int) $m->model_id);
            $activeTemporaryItems = $lockedItems->filter(
                static fn (MediaLibraryItem $item): bool => $item->is_temporary,
            );

            if ($activeTemporaryItems->isEmpty()) {
                return 0;
            }

            $activeMedia = $activeTemporaryItems
                ->flatMap(static fn (MediaLibraryItem $item) => $mediaByItemId->get($item->id, collect()))
                ->values();
            $freshUsageMap = $usageFinder->mapFor($activeMedia);

            $deletedCount = 0;

            foreach ($activeTemporaryItems as $lockedItem) {
                /** @var Collection<int, Media> $itemMedia */
                $itemMedia = $mediaByItemId->get($lockedItem->id, collect());
                $isNowReferenced = $itemMedia->contains(
                    static fn (Media $media): bool => count($freshUsageMap[$media->id] ?? []) > 0,
                );

                if ($isNowReferenced) {
                    $lockedItem->update(['is_temporary' => false]);

                    continue;
                }

                $deletedCount += max(1, $itemMedia->count());

                foreach ($itemMedia as $media) {
                    $media->delete();
                }

                $lockedItem->delete();
            }

            return $deletedCount;
        });
    }
}
