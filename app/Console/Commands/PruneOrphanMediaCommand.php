<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\MediaLibraryItem;
use App\Services\Media\MediaUsageFinder;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\MediaLibrary\MediaCollections\Filesystem as MediaFilesystem;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Throwable;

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
     * Recheck referensi satu kandidat di bawah row lock (`media` -> `media_library_items`).
     * Penghapusan baris DB dilakukan dengan `deleteQuietly()` di dalam transaksi,
     * sedangkan penghapusan berkas fisik + konversi dijalankan SETELAH transaksi
     * commit agar rollback DB tidak pernah meninggalkan metadata tanpa berkas.
     */
    private function pruneItemIfStillOrphan(MediaLibraryItem $item, MediaUsageFinder $usageFinder): int
    {
        /** @var array{deletedCount: int, mediaToPurge: list<Media>} $outcome */
        $outcome = DB::transaction(function () use ($item, $usageFinder): array {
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
                return ['deletedCount' => 0, 'mediaToPurge' => []];
            }

            foreach ($mediaItems as $media) {
                if ($usageFinder->blockingUsagesFor($media) !== []) {
                    $lockedItem->update(['is_temporary' => false]);

                    return ['deletedCount' => 0, 'mediaToPurge' => []];
                }
            }

            $mediaToPurge = [];
            $deletedCount = max(1, $mediaItems->count());

            foreach ($mediaItems as $media) {
                // Simpan relasi model di memori agar resolusi konversi setelah
                // commit tidak perlu query ke baris MediaLibraryItem yang sudah dihapus.
                $media->setRelation('model', $lockedItem);
                $media->deleteQuietly();
                $mediaToPurge[] = $media;
            }

            $lockedItem->unsetRelation('media');
            $lockedItem->delete();

            return [
                'deletedCount' => $deletedCount,
                'mediaToPurge' => $mediaToPurge,
            ];
        });

        $this->removeCommittedMediaFiles($outcome['mediaToPurge']);

        return $outcome['deletedCount'];
    }

    /**
     * Kunci seluruh baris `media` (id ASC) lalu `media_library_items` (id ASC)
     * pada sub-batch ini, jalankan satu recheck `mapFor()` di bawah row lock,
     * dan tunda penghapusan berkas fisik sampai transaksi DB benar-benar commit.
     * Bila terjadi kegagalan di tengah batch, rollback DB mengembalikan seluruh
     * metadata dengan seluruh berkas fisik yang belum tersentuh.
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

        /** @var array{deletedCount: int, mediaToPurge: list<Media>} $outcome */
        $outcome = DB::transaction(function () use ($itemIds, $usageFinder): array {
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
                return ['deletedCount' => 0, 'mediaToPurge' => []];
            }

            $activeMedia = $activeTemporaryItems
                ->flatMap(static fn (MediaLibraryItem $item) => $mediaByItemId->get($item->id, collect()))
                ->values();
            $freshUsageMap = $usageFinder->mapFor($activeMedia);

            $deletedCount = 0;
            $mediaToPurge = [];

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
                    $media->setRelation('model', $lockedItem);
                    $media->deleteQuietly();
                    $mediaToPurge[] = $media;
                }

                $lockedItem->unsetRelation('media');
                $lockedItem->delete();
            }

            return [
                'deletedCount' => $deletedCount,
                'mediaToPurge' => $mediaToPurge,
            ];
        });

        $this->removeCommittedMediaFiles($outcome['mediaToPurge']);

        return $outcome['deletedCount'];
    }

    /**
     * Bersihkan berkas asli, konversi, dan responsive images setelah transaksi
     * penghapusan metadata berhasil commit. Kegagalan I/O pada satu berkas
     * dilaporkan tanpa menggagalkan pembersihan berkas lainnya di batch yang sama.
     *
     * @param  list<Media>  $committedDeletedMedia
     */
    private function removeCommittedMediaFiles(array $committedDeletedMedia): void
    {
        if ($committedDeletedMedia === []) {
            return;
        }

        $mediaFilesystem = app(MediaFilesystem::class);

        foreach ($committedDeletedMedia as $deletedMedia) {
            try {
                $mediaFilesystem->removeAllFiles($deletedMedia);
            } catch (Throwable $e) {
                report($e);
                $this->warn(
                    "Gagal membersihkan berkas fisik media #{$deletedMedia->id} ({$deletedMedia->file_name}): {$e->getMessage()}",
                );
            }
        }
    }
}
