<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Models\MediaLibraryItem;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * Koordinasi penulisan referensi media dengan penghapusan manual & prune.
 *
 * Setiap transaksi penulis konten/tampilan mengunci baris `media` (diurutkan
 * naik menurut ID), memverifikasi berkas masih ada di database maupun disk,
 * lalu mengunci `media_library_items` (diurutkan naik menurut ID) untuk
 * mempromosikan upload sementara menjadi permanen di dalam transaksi yang
 * sama. Urutan kunci `media (id ASC) -> media_library_items (id ASC)` identik
 * dengan `MediaController::destroy()` dan `PruneOrphanMediaCommand`, sehingga
 * dua transaksi paralel pada PostgreSQL selalu terserialisasi tanpa deadlock:
 *   - Simpan menang => berkas tetap ada dan berstatus permanen.
 *   - Hapus menang  => simpan menolak referensi rusak dengan ValidationException.
 */
class MediaReferenceGuard
{
    private const URL_TOKEN_PATTERN = '~(?:https?://[^\s"\'<>()]+|//[^\s"\'<>()]+|/[^\s"\'<>()]+|(?<![\w/.-])storage/[^\s"\'<>()]+)~';

    /**
     * Kunci, validasi keberadaan, dan promosikan media internal yang dirujuk
     * payload ini. Wajib dipanggil di dalam `DB::transaction()` agar row lock
     * bertahan sampai referensi ter-commit (atau rollback bila ditolak).
     *
     * @param  array<string, mixed>  $fieldsByErrorKey  kunci error validasi => nilai/struktur payload
     * @param  array<string, ?int>  $explicitMediaIdsByErrorKey  kunci error validasi => ID media eksplisit
     * @param  list<int>  $alsoLockMediaIds  ID media tambahan yang ikut dikunci dalam urutan sama (mis. featured lama)
     *
     * @throws ValidationException bila ada referensi media internal yang sudah dihapus/tidak ada
     */
    public function lockValidateAndPromote(
        array $fieldsByErrorKey,
        array $explicitMediaIdsByErrorKey = [],
        array $alsoLockMediaIds = [],
    ): void {
        $references = $this->extractReferences($fieldsByErrorKey, $explicitMediaIdsByErrorKey);

        $referencedIds = array_map(
            static fn (array $ref): int => $ref['media_id'],
            $references,
        );
        $idsToLock = array_values(array_unique([
            ...$referencedIds,
            ...array_filter($alsoLockMediaIds, static fn (int $id): bool => $id > 0),
        ]));
        sort($idsToLock, SORT_NUMERIC);

        if ($idsToLock === []) {
            return;
        }

        $lockedMediaById = Media::query()
            ->whereIn('id', $idsToLock)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        if ($references === []) {
            return;
        }

        $errors = [];
        $validReferencedMedia = [];

        foreach ($references as $reference) {
            $media = $lockedMediaById->get($reference['media_id']);

            if (! $media instanceof Media || ! $this->matchesStoredMedia($media, $reference['sub_dir'], $reference['file_name'])) {
                $errors[$reference['error_key']] ??= 'Berkas media yang dipilih tidak ditemukan atau telah dihapus. '
                    .'Pilih ulang berkas dari Pustaka Media.';

                continue;
            }

            $validReferencedMedia[$media->id] = $media;
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $libraryItemIds = [];

        foreach ($validReferencedMedia as $media) {
            if ($media->model_type === MediaLibraryItem::class) {
                $libraryItemIds[] = (int) $media->model_id;
            }
        }

        $libraryItemIds = array_values(array_unique(array_filter(
            $libraryItemIds,
            static fn (int $id): bool => $id > 0,
        )));
        sort($libraryItemIds, SORT_NUMERIC);

        if ($libraryItemIds === []) {
            return;
        }

        $lockedItems = MediaLibraryItem::query()
            ->whereIn('id', $libraryItemIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $temporaryIds = $lockedItems
            ->filter(static fn (MediaLibraryItem $item): bool => $item->is_temporary)
            ->pluck('id')
            ->all();

        if ($temporaryIds !== []) {
            MediaLibraryItem::query()
                ->whereIn('id', $temporaryIds)
                ->update(['is_temporary' => false]);
        }
    }

    /**
     * @param  array<string, mixed>  $fieldsByErrorKey
     * @param  array<string, ?int>  $explicitMediaIdsByErrorKey
     * @return list<array{media_id: int, sub_dir: ?string, file_name: ?string, error_key: string}>
     */
    private function extractReferences(
        array $fieldsByErrorKey,
        array $explicitMediaIdsByErrorKey,
    ): array {
        $diskName = (string) (config('media-library.disk_name') ?: 'public');
        $diskBaseUrl = Storage::disk($diskName)->url('');
        $diskBasePath = trim((string) (parse_url($diskBaseUrl, PHP_URL_PATH) ?: '/storage'), '/');
        $mediaPrefix = trim((string) config('media-library.prefix', ''), '/');
        $storageRelativePrefix = $mediaPrefix !== ''
            ? $diskBasePath.'/'.$mediaPrefix
            : $diskBasePath;

        $localHosts = $this->allowedInternalHosts($diskBaseUrl);
        $references = [];
        $seen = [];

        foreach ($explicitMediaIdsByErrorKey as $errorKey => $mediaId) {
            if ($mediaId === null) {
                continue;
            }

            $dedupKey = "{$errorKey}:id:{$mediaId}";

            if (! isset($seen[$dedupKey])) {
                $seen[$dedupKey] = true;
                $references[] = [
                    'media_id' => $mediaId,
                    'sub_dir' => null,
                    'file_name' => null,
                    'error_key' => (string) $errorKey,
                ];
            }
        }

        foreach ($fieldsByErrorKey as $errorKey => $fieldValue) {
            $fieldKey = $errorKey !== '' ? $errorKey : 'media';

            foreach ($this->flattenStrings($fieldValue) as $text) {
                if ($text === '') {
                    continue;
                }

                preg_match_all(self::URL_TOKEN_PATTERN, $text, $matches);

                foreach ($matches[0] as $rawToken) {
                    $parsed = $this->parseInternalMediaToken(
                        $rawToken,
                        $storageRelativePrefix,
                        $localHosts,
                    );

                    if ($parsed === null) {
                        continue;
                    }

                    $dedupKey = "{$fieldKey}:{$parsed['media_id']}:{$parsed['sub_dir']}:{$parsed['file_name']}";

                    if (! isset($seen[$dedupKey])) {
                        $seen[$dedupKey] = true;
                        $references[] = [
                            'media_id' => $parsed['media_id'],
                            'sub_dir' => $parsed['sub_dir'],
                            'file_name' => $parsed['file_name'],
                            'error_key' => $fieldKey,
                        ];
                    }
                }
            }
        }

        return $references;
    }

    /**
     * @param  list<string>  $localHosts
     * @return array{media_id: int, sub_dir: string, file_name: string}|null
     */
    private function parseInternalMediaToken(
        string $rawToken,
        string $storageRelativePrefix,
        array $localHosts,
    ): ?array {
        $token = $this->stripTrailingPunctuationAndQuery($rawToken);

        if ($token === '') {
            return null;
        }

        if (str_starts_with($token, 'http://') || str_starts_with($token, 'https://') || str_starts_with($token, '//')) {
            $host = strtolower((string) parse_url($token, PHP_URL_HOST));

            if ($host === '' || ! in_array($host, $localHosts, true)) {
                return null;
            }

            $path = (string) (parse_url($token, PHP_URL_PATH) ?: '');
        } else {
            $path = $token;
        }

        $normalizedPath = ltrim($path, '/');
        $expectedPrefix = $storageRelativePrefix.'/';

        if (! str_starts_with($normalizedPath, $expectedPrefix)) {
            return null;
        }

        $remainder = substr($normalizedPath, strlen($expectedPrefix));

        if (preg_match('~^([1-9]\d*)/(?:(conversions|responsive-images)/)?([^/]+)$~', $remainder, $matches) !== 1) {
            return null;
        }

        return [
            'media_id' => (int) $matches[1],
            'sub_dir' => $matches[2],
            'file_name' => rawurldecode($matches[3]),
        ];
    }

    private function matchesStoredMedia(Media $media, ?string $subDir, ?string $fileName): bool
    {
        if ($media->id <= 0) {
            return false;
        }

        if (! Storage::disk($media->disk)->exists($media->getPathRelativeToRoot())) {
            return false;
        }

        if ($subDir === null || $fileName === null) {
            return true;
        }

        if ($subDir === '') {
            return $fileName === $media->file_name;
        }

        $baseName = (string) pathinfo($media->file_name, PATHINFO_FILENAME);

        return $baseName !== '' && str_starts_with($fileName, $baseName);
    }

    /**
     * @return list<string>
     */
    private function allowedInternalHosts(string $diskBaseUrl): array
    {
        $hosts = [];

        foreach ([$diskBaseUrl, (string) config('app.url')] as $candidateUrl) {
            $host = strtolower((string) parse_url($candidateUrl, PHP_URL_HOST));

            if ($host !== '') {
                $hosts[] = $host;
            }
        }

        if (app()->bound('request')) {
            $requestHost = strtolower(request()->getHost());

            if ($requestHost !== '') {
                $hosts[] = $requestHost;
            }
        }

        return array_values(array_unique($hosts));
    }

    private function stripTrailingPunctuationAndQuery(string $token): string
    {
        while ($token !== '' && str_contains(',.;:!?)]}', substr($token, -1))) {
            $token = substr($token, 0, -1);
        }

        $suffixStart = strcspn($token, '?#');

        return $suffixStart < strlen($token)
            ? substr($token, 0, $suffixStart)
            : $token;
    }

    /**
     * @return list<string>
     */
    private function flattenStrings(mixed $value): array
    {
        if (is_string($value)) {
            return [$value];
        }

        if (! is_array($value)) {
            return [];
        }

        $strings = [];

        foreach ($value as $item) {
            foreach ($this->flattenStrings($item) as $nested) {
                $strings[] = $nested;
            }
        }

        return $strings;
    }
}
