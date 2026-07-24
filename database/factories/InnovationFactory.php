<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Innovation;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Innovation> */
class InnovationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => $this->faker->sentence(3),
            'icon' => $this->faker->randomElement(['FileText', 'MonitorSmartphone', 'ShieldCheck']),
            'link' => $this->faker->url(),
            'sort_order' => $this->faker->numberBetween(0, 20),
        ];
    }
}
