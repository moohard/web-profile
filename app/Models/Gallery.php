<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $slug
 * @property bool $is_active
 */
class Gallery extends Model
{
    use HasTranslations;
    use LogsAdminActivity;

    protected $fillable = ['slug', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /** @return HasMany<GalleryImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(GalleryImage::class)->orderBy('sort_order');
    }

    /** @return HasMany<GalleryTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(GalleryTranslation::class);
    }
}
