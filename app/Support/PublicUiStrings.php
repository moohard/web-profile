<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Lang;

final class PublicUiStrings
{
    /** @return array<string, mixed> */
    public static function forLocale(?string $locale = null): array
    {
        $locale ??= app()->getLocale();

        return Cache::remember("public_ui_strings.{$locale}", now()->addHour(), function () use ($locale): array {
            $strings = Lang::get('public', [], $locale);

            return is_array($strings) ? $strings : [];
        });
    }
}
