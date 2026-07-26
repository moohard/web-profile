<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Database\Factories\AwardFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $title
 * @property ?string $description
 * @property ?string $image_path Path string dari MediaPicker, bukan Media Library pada v1.
 * @property ?int $year
 * @property ?string $link
 * @property int $sort_order
 */
class Award extends Model
{
    /** @use HasFactory<AwardFactory> */
    use HasFactory;

    use LogsAdminActivity;

    protected $fillable = [
        'title',
        'description',
        'image_path',
        'year',
        'link',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'sort_order' => 'integer',
        ];
    }
}
