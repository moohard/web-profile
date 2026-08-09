<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Database\Factories\LanguageFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * @property int $id
 * @property string $code
 * @property string $name
 * @property bool $is_default
 * @property bool $is_active
 * @property int $sort_order
 */
class Language extends Model
{
    private static ?self $currentLanguage = null;

    /** @use HasFactory<LanguageFactory> */
    use HasFactory;

    use LogsAdminActivity;

    protected $fillable = ['code', 'name', 'is_default', 'is_active', 'sort_order'];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query
            ->where('is_active', true)
            ->orderByDesc('is_default')
            ->orderBy('sort_order');
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeDefault(Builder $query): Builder
    {
        return $query->where('is_default', true);
    }

    /** Resolve code (mis. 'en') ke ID, dengan cache 1 jam. */
    public static function idFor(string $code): int
    {
        // Cast ke int: driver pgsql/cache sering mengembalikan ID sebagai string.
        return (int) Cache::remember("language.id_for.{$code}", now()->addHour(), function () use ($code): int {
            $id = static::where('code', $code)->value('id');

            if ($id === null) {
                throw new \RuntimeException("Language [{$code}] tidak ditemukan.");
            }

            return (int) $id;
        });
    }

    /**
     * Ambil model bahasa default.
     * Cache hanya menyimpan code (string) agar tidak terjadi __PHP_Incomplete_Class.
     */
    public static function defaultModel(): self
    {
        $code = Cache::remember('language.default_code', now()->addHour(), function () {
            return static::default()->value('code')
                ?? throw new \RuntimeException('Default language not found.');
        });

        return static::where('code', $code)->firstOrFail();
    }

    public static function current(): self
    {
        $locale = app()->getLocale();

        if (static::$currentLanguage?->code === $locale) {
            return static::$currentLanguage;
        }

        return static::$currentLanguage = static::where('code', $locale)->first()
            ?? static::defaultModel();
    }

    public function isInUse(): bool
    {
        $translationModels = [
            CategoryTranslation::class,
            ContentTypeTranslation::class,
            GalleryImageTranslation::class,
            GalleryTranslation::class,
            MenuItemTranslation::class,
            PageTranslation::class,
            PostTranslation::class,
            RatingCriterionTranslation::class,
            SettingTranslation::class,
            HomepageLinkTranslation::class,
            AwardTranslation::class,
            InnovationTranslation::class,
            IntegrityZoneTranslation::class,
            TagTranslation::class,
            WidgetTranslation::class,
        ];

        foreach ($translationModels as $translationModel) {
            if ($translationModel::query()->where('language_id', $this->id)->exists()) {
                return true;
            }
        }

        return false;
    }

    /**
     * Reset cache bahasa secara selektif — panggil setelah seeder / perubahan tabel languages.
     * Hanya menghapus key milik model ini (tidak Cache::flush global) agar cache lain aman.
     */
    public static function flushCache(?string $previousCode = null): void
    {
        static::$currentLanguage = null;
        Cache::forget('language.default_code');
        Cache::forget('language.default');

        if ($previousCode !== null) {
            Cache::forget("language.id_for.{$previousCode}");
        }

        // Hapus key id_for.{code} untuk seluruh kode yang saat ini ada di tabel.
        foreach (static::query()->pluck('code') as $code) {
            Cache::forget("language.id_for.{$code}");
        }
    }
}
