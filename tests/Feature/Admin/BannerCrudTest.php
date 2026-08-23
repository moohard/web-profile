<?php

declare(strict_types=1);

use App\Models\Banner;
use App\Models\Language;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function bannerCrudAdmin(): User
{
    return User::query()->where('email', config('admin.email'))->firstOrFail();
}

function bannerPayload(array $overrides = []): array
{
    $idLang = Language::idFor('id') ?? 1;
    $enLang = Language::idFor('en') ?? 2;

    return array_replace([
        'translations' => [
            [
                'language_id' => $idLang,
                'title' => 'Maklumat Pelayanan Terpadu',
                'subtitle' => 'Komitmen pelayanan terbaik bagi masyarakat Penajam',
                'eyebrow' => 'MAKLUMAT PELAYANAN',
                'cta_text' => 'Lihat Lebih Lanjut',
                'secondary_cta_text' => 'Informasi SIPP',
            ],
            [
                'language_id' => $enLang,
                'title' => 'Integrated Public Service Charter',
                'subtitle' => 'Committed to delivering excellent judicial service',
                'eyebrow' => 'SERVICE CHARTER',
                'cta_text' => 'Learn More',
                'secondary_cta_text' => 'Case Info',
            ],
        ],
        'image_path' => '/images/banners/banner-1-ecourt.svg',
        'video_path' => null,
        'media_type' => 'image',
        'cta_link' => 'https://ecourt.mahkamahagung.go.id',
        'secondary_cta_link' => 'https://sipp.pa-penajam.go.id',
        'is_active' => true,
        'sort_order' => 1,
    ], $overrides);
}

it('tamu diarahkan ke login saat mengakses banner hero admin', function (): void {
    $this->get('/admin/banners')->assertRedirect('/login');
});

it('pengguna tanpa izin tidak dapat mengakses banner hero admin', function (): void {
    $this->actingAs(User::factory()->create())
        ->get('/admin/banners')
        ->assertForbidden();
});

it('admin dapat mengelola banner hero', function (): void {
    $this->actingAs(bannerCrudAdmin())
        ->get('/admin/banners')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/banners/index')
            ->has('banners')
        );

    $this->actingAs(bannerCrudAdmin())
        ->post('/admin/banners', bannerPayload())
        ->assertRedirect('/admin/banners');

    $createdBanner = Banner::query()->where('title', 'Maklumat Pelayanan Terpadu')->firstOrFail();
    expect($createdBanner->is_active)->toBeTrue()
        ->and($createdBanner->sort_order)->toBe(1)
        ->and($createdBanner->translations)->toHaveCount(2);

    $idLang = Language::idFor('id') ?? 1;
    $this->actingAs(bannerCrudAdmin())
        ->put("/admin/banners/{$createdBanner->id}", bannerPayload([
            'translations' => [
                [
                    'language_id' => $idLang,
                    'title' => 'Maklumat Pelayanan Diperbarui',
                    'subtitle' => 'Penjelasan baru',
                    'eyebrow' => 'PENGUMUMAN RESMI',
                    'cta_text' => 'Buka Sekarang',
                    'secondary_cta_text' => null,
                ],
            ],
            'sort_order' => 5,
            'is_active' => false,
        ]))
        ->assertRedirect('/admin/banners');

    expect($createdBanner->refresh()->title)->toBe('Maklumat Pelayanan Diperbarui')
        ->and($createdBanner->sort_order)->toBe(5)
        ->and($createdBanner->is_active)->toBeFalse();

    $this->actingAs(bannerCrudAdmin())
        ->delete("/admin/banners/{$createdBanner->id}")
        ->assertRedirect('/admin/banners');

    $this->assertModelMissing($createdBanner);
});
