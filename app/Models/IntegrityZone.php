<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Database\Factories\IntegrityZoneFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $title
 * @property ?string $image_path Path string dari MediaPicker, bukan Media Library pada v1.
 * @property ?string $link
 * @property int $sort_order
 */
class IntegrityZone extends Model
{
    /** @use HasFactory<IntegrityZoneFactory> */
    use HasFactory;

    use HasTranslations;
    use LogsAdminActivity;

    protected $fillable = [
        'title',
        'image_path',
        'link',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<IntegrityZoneTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(IntegrityZoneTranslation::class);
    }
}
