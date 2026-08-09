<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use App\Support\HasTranslations;
use Database\Factories\InnovationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $title
 * @property string $icon Nama ikon Lucide.
 * @property string $link
 * @property int $sort_order
 */
class Innovation extends Model
{
    /** @use HasFactory<InnovationFactory> */
    use HasFactory;

    use HasTranslations;
    use LogsAdminActivity;

    protected $fillable = [
        'title',
        'icon',
        'link',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<InnovationTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(InnovationTranslation::class);
    }
}
