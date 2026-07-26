<?php

declare(strict_types=1);

namespace App\Models\Concerns;

use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * Audit log CRUD model admin (spatie/laravel-activitylog):
 * mencatat siapa (causer = user login), apa (atribut berubah), dan kapan.
 */
trait LogsAdminActivity
{
    use LogsActivity;

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logAll()
            ->logExcept([
                'password',
                'remember_token',
                'api_key',
                'two_factor_secret',
                'two_factor_recovery_codes',
            ])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }
}
