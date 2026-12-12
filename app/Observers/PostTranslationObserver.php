<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\ContentRevision;
use App\Models\PostTranslation;

class PostTranslationObserver
{
    /**
     * Snapshot nilai lama sebelum update — hanya bila judul/isi berubah.
     */
    public function updating(PostTranslation $translation): void
    {
        if (! $translation->isDirty(['title', 'body'])) {
            return;
        }

        $post = $translation->post;

        if ($post === null) {
            return;
        }

        ContentRevision::snapshotFor(
            $post,
            $translation->language_id,
            $translation->getOriginal('title'),
            $translation->getOriginal('body'),
        );
    }
}
