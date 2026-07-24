<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Award;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Award> */
class AwardFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => $this->faker->sentence(4),
            'description' => $this->faker->optional()->paragraph(),
            'image_path' => $this->faker->optional()->filePath(),
            'year' => $this->faker->optional()->numberBetween(2019, (int) now()->format('Y')),
            'link' => $this->faker->optional()->url(),
            'sort_order' => $this->faker->numberBetween(0, 20),
        ];
    }
}
