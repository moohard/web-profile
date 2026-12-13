<?php

declare(strict_types=1);

namespace App\Support;

final class SqlLike
{
    /**
     * Bungkus kata kunci pencarian sebagai pola substring LIKE yang aman
     * dengan meng-escape karakter wildcard %, _, dan \ (gunakan bersama ESCAPE '\').
     */
    public static function contains(string $term): string
    {
        $escaped = str_replace(
            ['\\', '%', '_'],
            ['\\\\', '\\%', '\\_'],
            mb_strtolower($term),
        );

        return "%{$escaped}%";
    }
}
