<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BannerTranslation extends Model
{
    use LogsAdminActivity;

    protected $fillable = [
        'banner_id',
        'language_id',
        'title',
        'subtitle',
        'eyebrow',
        'cta_text',
        'secondary_cta_text',
    ];

    /** @return BelongsTo<Banner, $this> */
    public function banner(): BelongsTo
    {
        return $this->belongsTo(Banner::class);
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
