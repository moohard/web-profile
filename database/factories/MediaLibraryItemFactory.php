<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\MediaLibraryItem;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaLibraryItem>
 */
class MediaLibraryItemFactory extends Factory
{
    protected $model = MediaLibraryItem::class;

    public function definition(): array
    {
        return [
            'uploaded_by' => User::factory(),
            'title' => fake()->sentence(3),
            'is_temporary' => false,
        ];
    }
}
