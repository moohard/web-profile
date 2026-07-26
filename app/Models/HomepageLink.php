<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Tautan/konten homepage yang dikelola admin (akses cepat, dokumen, info live, tautan terkait).
 *
 * @property int $id
 * @property string $group
 * @property string $title
 * @property ?string $description
 * @property ?string $url
 * @property ?string $icon
 * @property ?string $cta_label
 * @property ?string $badge
 * @property ?string $accent
 * @property ?string $tier
 * @property bool $is_external
 * @property bool $is_active
 * @property int $sort_order
 */
class HomepageLink extends Model
{
    use LogsAdminActivity;

    public const GROUPS = ['quick_access', 'document', 'live_info', 'related_link'];

    protected $fillable = [
        'group',
        'title',
        'description',
        'url',
        'icon',
        'cta_label',
        'badge',
        'accent',
        'tier',
        'is_external',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_external' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /** @param  Builder<HomepageLink>  $query */
    public function scopeActiveGroup(Builder $query, string $group): void
    {
        $query->where('group', $group)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id');
    }
}
