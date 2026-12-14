<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\Post;
use App\Models\Testimonial;
use Illuminate\Database\Eloquent\Model;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * Lindungi berkas terikat model (featured/hero/photo/content) yang URL-nya
 * dipakai ulang di tempat lain ketika model pemiliknya dihapus permanen
 * atau koleksi singleFile-nya diganti. Berkas yang masih direferensikan
 * dipindahkan ke kontainer Pustaka Media tanpa mengubah baris media selain
 * kepemilikannya, sehingga URL/path berkas tetap sama dan referensi mentah
 * di konten lain tidak rusak.
 */
class SharedMediaPreserver
{
    public function __construct(private readonly MediaUsageFinder $usageFinder) {}

    /**
     * Seluruh media milik model yang akan dihapus permanen.
     */
    public function preserveForDeletingParent(Model&HasMedia $parent, ?int $uploadedBy = null): void
    {
        foreach ($parent->media()->get() as $media) {
            if ($media instanceof Media) {
                $this->preserveIfExternallyReferenced($media, $parent, $uploadedBy);
            }
        }
    }

    /**
     * Media pada satu koleksi yang akan diganti (koleksi singleFile menghapus
     * berkas lama saat berkas baru ditambahkan).
     */
    public function preserveCollectionMedia(Model&HasMedia $parent, string $collection, ?int $uploadedBy = null): void
    {
        $existingMedia = $parent->media()
            ->where('collection_name', $collection)
            ->get();

        foreach ($existingMedia as $media) {
            if ($media instanceof Media) {
                $this->preserveIfExternallyReferenced($media, $parent, $uploadedBy);
            }
        }
    }

    private function preserveIfExternallyReferenced(Media $media, Model&HasMedia $parent, ?int $uploadedBy): void
    {
        $ownUsageKeys = $this->ownUsageKeys($parent);

        $externalUsages = array_filter(
            $this->usageFinder->blockingUsagesFor($media),
            static fn (array $usage): bool => ! in_array($usage['key'], $ownUsageKeys, true),
        );

        if ($externalUsages === []) {
            return;
        }

        $container = MediaLibraryItem::query()->create([
            'uploaded_by' => $uploadedBy,
            'title' => $media->file_name,
            'is_temporary' => false,
        ]);

        // Path berkas media library berbasis ID media, jadi memindahkan
        // kepemilikan baris ini tidak mengubah URL yang direferensikan.
        $media->forceFill([
            'model_type' => MediaLibraryItem::class,
            'model_id' => $container->id,
            'collection_name' => $media->mime_type === 'application/pdf' ? 'documents' : 'library',
        ])->save();

        // Relasi media induk mungkin sudah ter-preload dengan baris ini;
        // tanpa dibuang, clearMediaCollection()/penghapusan induk akan
        // menghapus media yang baru saja dipindahkan dari cache relasi.
        $parent->unsetRelation('media');
    }

    /**
     * Kunci pemakaian yang berasal dari model pemilik itu sendiri (isi,
     * hero, dan riwayat revisinya ikut hilang bersama model tersebut),
     * sehingga tidak ikut menghalangi penghapusan permanennya.
     *
     * @return list<string>
     */
    private function ownUsageKeys(Model&HasMedia $parent): array
    {
        return match (true) {
            $parent instanceof Post => ["post:{$parent->id}", "revision:post:{$parent->id}"],
            $parent instanceof Page => ["page:{$parent->id}", "revision:page:{$parent->id}"],
            $parent instanceof Testimonial => ["testimonial:{$parent->id}"],
            default => [],
        };
    }
}
