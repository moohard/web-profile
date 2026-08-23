<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Banner;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Banner> */
class BannerFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => $this->faker->sentence(4),
            'subtitle' => $this->faker->optional()->paragraph(),
            'eyebrow' => $this->faker->optional()->randomElement(['Layanan Prioritas', 'Zona Integritas', 'Pengumuman', 'Inovasi Pelayanan']),
            'image_path' => $this->faker->optional()->imageUrl(),
            'video_path' => null,
            'media_type' => 'image',
            'cta_text' => 'Ajukan Perkara',
            'cta_link' => 'https://ecourt.mahkamahagung.go.id',
            'secondary_cta_text' => 'Jadwal Sidang',
            'secondary_cta_link' => 'https://sipp.pa-penajam.go.id',
            'is_active' => true,
            'sort_order' => $this->faker->numberBetween(0, 10),
        ];
    }
}
