<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('homepage_links', function (Blueprint $table) {
            $table->id();
            $table->string('group')->index();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('url', 2048)->nullable();
            $table->string('icon')->nullable();
            $table->string('cta_label')->nullable();
            $table->string('badge')->nullable();
            $table->string('accent')->nullable();
            $table->string('tier')->nullable();
            $table->boolean('is_external')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        $this->seedDefaults();
    }

    public function down(): void
    {
        Schema::dropIfExists('homepage_links');
    }

    private function seedDefaults(): void
    {
        $now = now();
        $rows = [];
        $sort = 0;

        foreach ($this->quickAccessDefaults() as $item) {
            $rows[] = [
                'group' => 'quick_access',
                'title' => $item['title'],
                'description' => $item['description'],
                'url' => $item['url'],
                'icon' => $item['icon'],
                'cta_label' => $item['cta'],
                'badge' => null,
                'accent' => $item['accent'],
                'tier' => $item['tier'],
                'is_external' => $item['external'],
                'is_active' => true,
                'sort_order' => $sort += 10,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        $sort = 0;

        foreach ((array) config('homepage.documents', []) as $item) {
            $rows[] = [
                'group' => 'document',
                'title' => (string) ($item['title'] ?? ''),
                'description' => $item['description'] ?? null,
                'url' => $item['url'] ?? null,
                'icon' => null,
                'cta_label' => null,
                'badge' => null,
                'accent' => null,
                'tier' => null,
                'is_external' => false,
                'is_active' => true,
                'sort_order' => $sort += 10,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        $sort = 0;

        foreach ((array) config('homepage.live_info', []) as $item) {
            $rows[] = [
                'group' => 'live_info',
                'title' => (string) ($item['title'] ?? ''),
                'description' => $item['description'] ?? null,
                'url' => $item['url'] ?? null,
                'icon' => null,
                'cta_label' => null,
                'badge' => $item['badge'] ?? null,
                'accent' => $item['accent'] ?? 'green',
                'tier' => null,
                'is_external' => true,
                'is_active' => true,
                'sort_order' => $sort += 10,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        $sort = 0;

        foreach ((array) config('homepage.related_links', []) as $item) {
            $rows[] = [
                'group' => 'related_link',
                'title' => (string) ($item['label'] ?? ''),
                'description' => null,
                'url' => $item['url'] ?? null,
                'icon' => null,
                'cta_label' => null,
                'badge' => null,
                'accent' => null,
                'tier' => null,
                'is_external' => true,
                'is_active' => true,
                'sort_order' => $sort += 10,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if ($rows !== []) {
            DB::table('homepage_links')->insert($rows);
        }
    }

    /** @return list<array<string, mixed>> */
    private function quickAccessDefaults(): array
    {
        return [
            [
                'title' => 'Cek Perkara',
                'description' => 'Cek riwayat, tahapan, dan status perkara Anda secara daring melalui SIPP.',
                'url' => 'https://sipp.pa-penajam.go.id',
                'icon' => 'FileText',
                'external' => true,
                'cta' => 'Cek Perkara',
                'accent' => 'green',
                'tier' => 'primary',
            ],
            [
                'title' => 'E-Court',
                'description' => 'Layanan pendaftaran perkara, pembayaran, dan pemanggilan secara elektronik.',
                'url' => 'https://ecourt.mahkamahagung.go.id',
                'icon' => 'Scale',
                'external' => true,
                'cta' => 'Akses E-Court',
                'accent' => 'gold',
                'tier' => 'primary',
            ],
            [
                'title' => 'Biaya Perkara',
                'description' => 'Hitung estimasi panjar biaya perkara sesuai radius domisili pemohon.',
                'url' => '/biaya-perkara',
                'icon' => 'Calculator',
                'external' => false,
                'cta' => 'Hitung Biaya',
                'accent' => 'orange',
                'tier' => 'primary',
            ],
            [
                'title' => 'Pengaduan',
                'description' => 'Sampaikan pengaduan atau aspirasi pelayanan melalui SIWAS MA RI.',
                'url' => 'https://siwas.mahkamahagung.go.id',
                'icon' => 'MessageSquareWarning',
                'external' => true,
                'cta' => 'Kirim Pengaduan',
                'accent' => 'green',
                'tier' => 'primary',
            ],
            [
                'title' => 'Jadwal Sidang',
                'description' => 'Lihat jadwal dan informasi persidangan secara berkala.',
                'url' => 'https://sipp.pa-penajam.go.id/list_jadwal_sidang',
                'icon' => 'Calendar',
                'external' => true,
                'cta' => 'Lihat Jadwal',
                'accent' => 'green',
                'tier' => 'secondary',
            ],
            [
                'title' => 'Validasi Akta Cerai',
                'description' => 'Verifikasi keabsahan dokumen akta cerai yang diterbitkan.',
                'url' => '/validasi-akta-cerai',
                'icon' => 'FileCheck',
                'external' => false,
                'cta' => 'Validasi',
                'accent' => 'gold',
                'tier' => 'secondary',
            ],
            [
                'title' => 'Prodeo',
                'description' => 'Informasi syarat berperkara tanpa biaya (prodeo).',
                'url' => '/prodeo',
                'icon' => 'HandHelping',
                'external' => false,
                'cta' => 'Lihat Syarat',
                'accent' => 'orange',
                'tier' => 'secondary',
            ],
            [
                'title' => 'Gugatan Mandiri',
                'description' => 'Buat gugatan atau permohonan secara mandiri secara daring.',
                'url' => 'https://gugatanmandiri.badilag.net/',
                'icon' => 'Gavel',
                'external' => true,
                'cta' => 'Buat Gugatan',
                'accent' => 'green',
                'tier' => 'secondary',
            ],
            [
                'title' => 'PTSP',
                'description' => 'Pelayanan Terpadu Satu Pintu dan informasi petugas.',
                'url' => '/ptsp',
                'icon' => 'Users',
                'external' => false,
                'cta' => 'Info PTSP',
                'accent' => 'gold',
                'tier' => 'secondary',
            ],
        ];
    }
};
