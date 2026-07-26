<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Database\Factories\RatingCriterionFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property bool $is_active
 * @property int $sort_order
 */
class RatingCriterion extends Model
{
    /** @use HasFactory<RatingCriterionFactory> */
    use HasFactory;

    use HasTranslations;

    use LogsAdminActivity;

    protected $fillable = ['is_active', 'sort_order'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<RatingCriterionTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(RatingCriterionTranslation::class, 'criterion_id');
    }

    /** @return HasMany<RatingScore, $this> */
    public function scores(): HasMany
    {
        return $this->hasMany(RatingScore::class, 'criterion_id');
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true)->orderBy('sort_order');
    }
}
