<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\PageMode;
use App\Models\Concerns\LogsAdminActivity;
use App\Policies\PagePolicy;
use App\Support\HasTranslations;
use App\Support\Media\HasDefaultMediaConversions;
use Database\Factories\PageFactory;
use Illuminate\Database\Eloquent\Attributes\UsePolicy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\InteractsWithMedia;

/**
 * @property int $id
 * @property PageMode $mode
 * @property string $template_key
 * @property bool $hero_enabled
 * @property ?string $hero_image
 * @property bool $sidebar_enabled
 * @property ?Carbon $deleted_at
 */
#[UsePolicy(PagePolicy::class)]
class Page extends Model implements HasMedia
{
    use HasDefaultMediaConversions, InteractsWithMedia {
        HasDefaultMediaConversions::registerMediaConversions insteadof InteractsWithMedia;
    }

    /** @use HasFactory<PageFactory> */
    use HasFactory;

    use HasTranslations;
    use LogsAdminActivity;
    use SoftDeletes;

    protected $fillable = [
        'mode',
        'template_key',
        'hero_enabled',
        'hero_image',
        'sidebar_enabled',
    ];

    protected function casts(): array
    {
        return [
            'mode' => PageMode::class,
            'hero_enabled' => 'boolean',
            'sidebar_enabled' => 'boolean',
        ];
    }

    public function registerMediaCollections(): void
    {
        $this->addMediaCollection('hero_image')->singleFile();

        // Gambar inline di konten halaman — dipakai tombol "Unggah dari PC" di editor.
        $this->addMediaCollection('content');
    }

    /** @return HasMany<PageTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(PageTranslation::class);
    }

    /** @return MorphMany<ContentRevision, $this> */
    public function revisions(): MorphMany
    {
        return $this->morphMany(ContentRevision::class, 'revisionable');
    }
}
