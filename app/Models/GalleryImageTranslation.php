<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $gallery_image_id
 * @property int $language_id
 * @property ?string $caption
 */
class GalleryImageTranslation extends Model
{
    use LogsAdminActivity;

    protected $fillable = [
        'gallery_image_id',
        'language_id',
        'caption',
    ];

    /** @return BelongsTo<GalleryImage, $this> */
    public function galleryImage(): BelongsTo
    {
        return $this->belongsTo(GalleryImage::class);
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
