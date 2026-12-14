<?php

declare(strict_types=1);

namespace App\Actions\Posts;

use App\Models\Post;
use App\Services\Media\SharedMediaPreserver;
use Illuminate\Validation\ValidationException;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class SyncPostFeaturedMedia
{
    public function __construct(private readonly SharedMediaPreserver $sharedMediaPreserver) {}

    public function __invoke(Post $post, ?int $mediaId): ?Media
    {
        $current = $post->getFirstMedia('featured');

        if ($mediaId === null) {
            // Featured lama yang URL-nya dipakai ulang di tempat lain
            // dipindahkan ke pustaka agar tidak ikut terhapus.
            $this->sharedMediaPreserver->preserveCollectionMedia(
                $post,
                'featured',
                auth()->id() !== null ? (int) auth()->id() : $post->author_id,
            );
            $post->clearMediaCollection('featured');

            return null;
        }

        if ($current?->id === $mediaId) {
            return $current;
        }

        $source = Media::query()->findOrFail($mediaId);

        if (! str_starts_with((string) $source->mime_type, 'image/')) {
            throw ValidationException::withMessages([
                'featured_media_id' => 'Media unggulan harus berupa gambar.',
            ]);
        }

        // Koleksi featured bersifat singleFile: salinan baru menghapus
        // featured lama, jadi lindungi dulu bila masih direferensikan.
        $this->sharedMediaPreserver->preserveCollectionMedia(
            $post,
            'featured',
            auth()->id() !== null ? (int) auth()->id() : $post->author_id,
        );

        return $source->copy($post, 'featured');
    }
}
