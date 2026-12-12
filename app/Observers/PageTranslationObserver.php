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

        ContentRevision::snapshotFor(
            $page,
            $translation->language_id,
            $translation->getOriginal('title'),
            self::originalHtml($translation),
        );
    }

    /**
     * Ambil html dari konten original (kolom JSON: ['html' => ...]).
     */
    private static function originalHtml(PageTranslation $translation): ?string
    {
        $raw = $translation->getRawOriginal('content');

        if (is_array($raw)) {
            $html = $raw['html'] ?? null;

            return is_string($html) ? $html : null;
        }

        if (! is_string($raw) || $raw === '') {
            return null;
        }

        $decoded = json_decode($raw, true);
        $html = is_array($decoded) ? ($decoded['html'] ?? null) : null;

        return is_string($html) ? $html : null;
    }
}
