<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\ContentRevision;
use App\Models\PageTranslation;

class PageTranslationObserver
{
    /**
     * Snapshot nilai lama sebelum update — hanya bila judul/konten berubah.
     */
    public function updating(PageTranslation $translation): void
    {
        if (! $translation->isDirty(['title', 'content'])) {
            return;
        }

        $page = $translation->page;

        if ($page === null) {
            return;
        }

        $original = self::originalContent($translation);
        $html = $original['html'] ?? null;

        ContentRevision::snapshotFor(
            $page,
            $translation->language_id,
            $translation->getOriginal('title'),
            is_string($html) ? $html : null,
            $original,
        );
    }

    /**
     * Ambil seluruh konten original sebagai array (kolom JSON) agar snapshot
     * tidak lossy bila struktur memiliki key selain `html`.
     *
     * BATASAN RESTORE: payload utuh disimpan untuk arsip/audit, tetapi UI
     * dialog Riwayat hanya memulihkan judul + HTML (kolom `title`/`body`)
     * karena form tak punya field untuk key JSON lain. Payload tidak pernah
     * dirender mentah ke halaman.
     *
     * @return array<string, mixed>
     */
    private static function originalContent(PageTranslation $translation): array
    {
        $raw = $translation->getRawOriginal('content');

        if (is_array($raw)) {
            return $raw;
        }

        if (! is_string($raw) || $raw === '') {
            return [];
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : [];
    }
}
