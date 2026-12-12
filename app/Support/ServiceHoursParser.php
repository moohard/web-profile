<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Normalisasi baris jam pelayanan dari JSON SettingTranslation.
 */
final class ServiceHoursParser
{
    /**
     * @param  array<mixed>|null  $rows
     * @return list<array{label: string, hours: string, note: ?string, closed: bool}>
     */
    public static function normalize(?array $rows): array
    {
        if ($rows === null || $rows === []) {
            return [];
        }

        return array_values(collect($rows)
            ->filter(fn (mixed $row): bool => is_array($row))
            ->map(function (array $row): array {
                $hours = (string) ($row['hours'] ?? '');
                $closed = (bool) ($row['closed'] ?? false);

                return [
                    'label' => (string) ($row['label'] ?? ''),
                    'hours' => $hours,
                    'note' => isset($row['note']) && $row['note'] !== ''
                        ? (string) $row['note']
                        : null,
                    'closed' => $closed,
                ];
            })
            ->filter(fn (array $row): bool => $row['label'] !== '')
            ->all());
    }

    /**
     * @param  list<array{label: string, hours: string, note: ?string, closed: bool}>  $rows
     * @return list<array{label: string, hours: string}>
     */
    public static function forFooter(array $rows): array
    {
        return array_values(collect($rows)
            ->map(fn (array $row): array => [
                'label' => $row['label'],
                'hours' => $row['hours'],
            ])
            ->filter(fn (array $row): bool => $row['hours'] !== '')
            ->all());
    }
}
