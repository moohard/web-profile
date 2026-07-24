<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\IntegrityZoneFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $title
 * @property ?string $image_path Path string dari MediaPicker, bukan Media Library pada v1.
 * @property ?string $link
 * @property int $sort_order
 */
class IntegrityZone extends Model
{
    /** @use HasFactory<IntegrityZoneFactory> */
    use HasFactory;

    protected $fillable = [
        'title',
        'image_path',
        'link',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }
}
