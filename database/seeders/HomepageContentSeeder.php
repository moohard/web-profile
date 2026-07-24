<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Award;
use App\Models\Innovation;
use App\Models\IntegrityZone;
use Illuminate\Database\Seeder;

class HomepageContentSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->awards() as $award) {
            Award::query()->updateOrCreate(['title' => $award['title']], $award);
        }

        foreach ($this->integrityZones() as $integrityZone) {
            IntegrityZone::query()->updateOrCreate(['title' => $integrityZone['title']], $integrityZone);
        }

        foreach ($this->innovations() as $innovation) {
            Innovation::query()->updateOrCreate(['title' => $innovation['title']], $innovation);
        }
    }

    /** @return array<int, array<string, int|string|null>> */
    private function awards(): array
    {
        return [
            [
                'title' => 'Peringkat 1 Zona Integritas WBK',
                'description' => 'Penghargaan atas pembangunan Zona Integritas menuju Wilayah Bebas dari Korupsi.',
                'image_path' => null,
                'year' => 2024,
                'link' => null,
                'sort_order' => 1,
            ],
            [
                'title' => 'Pengadilan Agama Berkinerja Terbaik',
                'description' => 'Apresiasi atas kinerja pelayanan dan administrasi peradilan.',
                'image_path' => null,
                'year' => 2024,
                'link' => null,
                'sort_order' => 2,
            ],
            [
                'title' => 'Pelayanan Terpadu Satu Pintu Terbaik',
                'description' => 'Penghargaan atas inovasi dan kualitas Pelayanan Terpadu Satu Pintu.',
                'image_path' => null,
                'year' => 2023,
                'link' => null,
                'sort_order' => 3,
            ],
            [
                'title' => 'Kepatuhan Standar Pelayanan Publik',
                'description' => 'Pengakuan terhadap pemenuhan standar pelayanan publik.',
                'image_path' => null,
                'year' => 2023,
                'link' => null,
                'sort_order' => 4,
            ],
        ];
    }

    /** @return array<int, array<string, int|string|null>> */
    private function integrityZones(): array
    {
        return [
            ['title' => 'Manajemen Perubahan', 'image_path' => null, 'link' => null, 'sort_order' => 1],
            ['title' => 'Penataan Tata Laksana', 'image_path' => null, 'link' => null, 'sort_order' => 2],
            ['title' => 'Penataan Sistem Manajemen SDM', 'image_path' => null, 'link' => null, 'sort_order' => 3],
            ['title' => 'Penguatan Akuntabilitas Kinerja', 'image_path' => null, 'link' => null, 'sort_order' => 4],
            ['title' => 'Penguatan Pengawasan', 'image_path' => null, 'link' => null, 'sort_order' => 5],
            ['title' => 'Peningkatan Kualitas Pelayanan Publik', 'image_path' => null, 'link' => null, 'sort_order' => 6],
        ];
    }

    /** @return array<int, array<string, int|string>> */
    private function innovations(): array
    {
        return [
            ['title' => 'E-Court', 'icon' => 'MonitorSmartphone', 'link' => 'https://ecourt.mahkamahagung.go.id/', 'sort_order' => 1],
            ['title' => 'PTSP Online', 'icon' => 'Building2', 'link' => '/layanan/ptsp-online', 'sort_order' => 2],
            ['title' => 'Validasi Akta Cerai Online', 'icon' => 'BadgeCheck', 'link' => '/layanan/validasi-akta-cerai', 'sort_order' => 3],
            ['title' => 'E-Register Perkara', 'icon' => 'BookOpenCheck', 'link' => '/layanan/e-register-perkara', 'sort_order' => 4],
            ['title' => 'Informasi Perkara', 'icon' => 'SearchCheck', 'link' => '/layanan/informasi-perkara', 'sort_order' => 5],
            ['title' => 'Pengaduan Online', 'icon' => 'MessageSquareWarning', 'link' => '/layanan/pengaduan-online', 'sort_order' => 6],
        ];
    }
}
