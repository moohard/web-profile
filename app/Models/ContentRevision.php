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
 * @property ?array<string, mixed> $payload
 */
class ContentRevision extends Model
{
    /** Simpan maksimal 50 revisi terbaru per terjemahan; sisanya dipangkas. */
    public const RETENTION_LIMIT = 50;

    protected $fillable = [
        'revisionable_type',
        'revisionable_id',
        'language_id',
        'user_id',
        'title',
        'body',
        'payload',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['payload' => 'array'];
    }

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
     * Simpan snapshot nilai lama. user_id adalah pengguna yang membuat versi
     * BARU (pengganti snapshot ini), bukan penulis snapshot — label UI memakai
     * "Diganti oleh". Retensi dipangkas ke 50 terbaru per terjemahan.
     *
     * @param  array<string, mixed>|null  $payload
     */
    public static function snapshotFor(
        Model $revisionable,
        int $languageId,
        ?string $title,
        ?string $body,
        ?array $payload = null,
    ): self {
        $revision = self::query()->create([
            'revisionable_type' => $revisionable->getMorphClass(),
            'revisionable_id' => $revisionable->getKey(),
            'language_id' => $languageId,
            'user_id' => auth()->id(),
            'title' => $title,
            'body' => $body,
            'payload' => $payload,
        ]);

        $keepIds = self::query()
            ->where('revisionable_type', $revision->revisionable_type)
            ->where('revisionable_id', $revision->revisionable_id)
            ->where('language_id', $languageId)
            ->latest('id')
            ->limit(self::RETENTION_LIMIT)
            ->pluck('id');

        self::query()
            ->where('revisionable_type', $revision->revisionable_type)
            ->where('revisionable_id', $revision->revisionable_id)
            ->where('language_id', $languageId)
            ->whereNotIn('id', $keepIds)
            ->delete();

        return $revision;
    }
}
