<?php

declare(strict_types=1);

namespace App\Models;

use App\Support\Media\HasDefaultMediaConversions;
use Database\Factories\MediaLibraryItemFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\InteractsWithMedia;

/**
 * Kontainer pustaka media bersama agar admin dapat mengunggah gambar maupun
 * dokumen PDF tanpa harus menentukan ID database, model, atau nama koleksi.
 *
 * @property int $id
 * @property ?int $uploaded_by
 * @property ?string $title
 * @property bool $is_temporary
 */
class MediaLibraryItem extends Model implements HasMedia
{
    use HasDefaultMediaConversions, InteractsWithMedia {
        HasDefaultMediaConversions::registerMediaConversions insteadof InteractsWithMedia;
    }

    /** @use HasFactory<MediaLibraryItemFactory> */
    use HasFactory;

    protected $fillable = [
        'uploaded_by',
        'title',
        'is_temporary',
    ];

    protected function casts(): array
    {
        return [
            'is_temporary' => 'boolean',
        ];
    }

    public function registerMediaCollections(): void
    {
        $this->addMediaCollection('library')
            ->withResponsiveImages();

        $this->addMediaCollection('documents');
    }

    /** @return BelongsTo<User, $this> */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
