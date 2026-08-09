<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IntegrityZoneTranslation extends Model
{
    use LogsAdminActivity;

    protected $fillable = ['integrity_zone_id', 'language_id', 'title'];

    /** @return BelongsTo<IntegrityZone, $this> */
    public function integrityZone(): BelongsTo
    {
        return $this->belongsTo(IntegrityZone::class);
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
