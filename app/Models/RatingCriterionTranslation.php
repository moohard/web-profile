<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $criterion_id
 * @property int $language_id
 * @property string $name
 */
class RatingCriterionTranslation extends Model
{
    use LogsAdminActivity;

    /** Nama tabel plural non-standar (bukan rating_criterion_translations). */
    protected $table = 'rating_criteria_translations';

    protected $fillable = ['criterion_id', 'language_id', 'name'];

    /** @return BelongsTo<RatingCriterion, $this> */
    public function criterion(): BelongsTo
    {
        return $this->belongsTo(RatingCriterion::class, 'criterion_id');
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
