<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $homepage_link_id
 * @property int $language_id
 * @property string $title
 * @property ?string $description
 * @property ?string $cta_label
 */
class HomepageLinkTranslation extends Model
{
    use LogsAdminActivity;

    protected $fillable = [
        'homepage_link_id',
        'language_id',
        'title',
        'description',
        'cta_label',
    ];

    /** @return BelongsTo<HomepageLink, $this> */
    public function homepageLink(): BelongsTo
    {
        return $this->belongsTo(HomepageLink::class);
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
