<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Database\Factories\BannerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $title
 * @property ?string $subtitle
 * @property ?string $eyebrow
 * @property ?string $image_path
 * @property ?string $video_path
 * @property string $media_type
 * @property ?string $cta_text
 * @property ?string $cta_link
 * @property ?string $secondary_cta_text
 * @property ?string $secondary_cta_link
 * @property bool $is_active
 * @property int $sort_order
 */
class Banner extends Model
{
    /** @use HasFactory<BannerFactory> */
    use HasFactory;

    use HasTranslations;
    use LogsAdminActivity;

    protected $fillable = [
        'title',
        'subtitle',
        'eyebrow',
        'image_path',
        'video_path',
        'media_type',
        'cta_text',
        'cta_link',
        'secondary_cta_text',
        'secondary_cta_link',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<BannerTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(BannerTranslation::class);
    }
}
