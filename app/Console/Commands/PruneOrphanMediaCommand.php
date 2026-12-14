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
            ->chunkById(50, function (Collection $candidates) use ($usageFinder, $dryRun, &$deletedCount): void {
                // Scan awal per chunk hanya untuk memilah kandidat; keputusan
                // hapus selalu berdasarkan recheck segar per item di bawah,
                // agar referensi yang muncul setelah scan tidak ikut terhapus.
                $allMedia = $candidates
                    ->flatMap(fn (MediaLibraryItem $item) => $item->media)
                    ->values();
                $usageMap = $usageFinder->mapFor($allMedia);

                foreach ($candidates as $item) {
                    $isReferencedAtScan = $item->media->contains(
                        fn ($media): bool => count($usageMap[$media->id] ?? []) > 0,
                    );

                    if ($dryRun) {
                        if (! $isReferencedAtScan) {
                            $deletedCount += max(1, $item->media->count());
                        }

                        continue;
                    }

                    $deletedCount += $this->pruneItemIfStillOrphan($item, $usageFinder);
                }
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
}
