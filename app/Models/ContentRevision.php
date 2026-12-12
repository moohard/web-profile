<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Snapshot judul + isi terjemahan sebelum diubah (riwayat revisi ala
 * wp-admin). Ditulis otomatis oleh observer saat judul/isi berubah.
 *
 * @property int $id
 * @property string $revisionable_type
 * @property int $revisionable_id
 * @property int $language_id
 * @property ?int $user_id
 * @property ?string $title
 * @property ?string $body
 */
class ContentRevision extends Model
{
    protected $fillable = [
        'revisionable_type',
        'revisionable_id',
        'language_id',
        'user_id',
        'title',
        'body',
    ];

    /** @return MorphTo<Model, $this> */
    public function revisionable(): MorphTo
    {
        return $this->morphTo();
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Simpan snapshot nilai lama. user_id diisi dari sesi login bila ada.
     */
    public static function snapshotFor(
        Model $revisionable,
        int $languageId,
        ?string $title,
        ?string $body,
    ): self {
        return self::query()->create([
            'revisionable_type' => $revisionable->getMorphClass(),
            'revisionable_id' => $revisionable->getKey(),
            'language_id' => $languageId,
            'user_id' => auth()->id(),
            'title' => $title,
            'body' => $body,
        ]);
    }
}
