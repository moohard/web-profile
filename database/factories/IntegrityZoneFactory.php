<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\IntegrityZone;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<IntegrityZone> */
class IntegrityZoneFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => $this->faker->sentence(3),
            'image_path' => $this->faker->optional()->filePath(),
            'link' => $this->faker->optional()->url(),
            'sort_order' => $this->faker->numberBetween(0, 20),
        ];
    }
}
