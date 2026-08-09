<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Database\Factories\AwardFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $title
 * @property ?string $description
 * @property ?string $image_path Path string dari MediaPicker, bukan Media Library pada v1.
 * @property ?int $year
 * @property ?string $link
 * @property int $sort_order
 */
class Award extends Model
{
    /** @use HasFactory<AwardFactory> */
    use HasFactory;

    use HasTranslations;
    use LogsAdminActivity;

    protected $fillable = [
        'title',
        'description',
        'image_path',
        'year',
        'link',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<AwardTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(AwardTranslation::class);
    }
}
