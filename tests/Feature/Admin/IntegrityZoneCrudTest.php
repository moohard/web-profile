<?php

declare(strict_types=1);

use App\Models\IntegrityZone;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function integrityZoneCrudAdmin(): User
{
    return User::query()->where('email', config('admin.email'))->firstOrFail();
}

function integrityZonePayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Zona Integritas',
        'image_path' => '/storage/media/zona-integritas.jpg',
        'link' => '/zona-integritas',
        'sort_order' => 1,
    ], $overrides);
}

it('tamu diarahkan ke login saat mengakses zona integritas', function (): void {
    $this->get('/admin/integrity-zones')->assertRedirect('/login');
});

it('pengguna tanpa izin tidak dapat mengakses zona integritas', function (): void {
    $this->actingAs(User::factory()->create())
        ->get('/admin/integrity-zones')
        ->assertForbidden();
});

it('admin dapat mengelola zona integritas', function (): void {
    IntegrityZone::factory()->create(['sort_order' => 2]);

    $this->actingAs(integrityZoneCrudAdmin())
        ->get('/admin/integrity-zones')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/integrity-zones/index')
            ->has('integrityZones')
        );

    $this->actingAs(integrityZoneCrudAdmin())
        ->post('/admin/integrity-zones', integrityZonePayload())
        ->assertRedirect('/admin/integrity-zones');

    $createdIntegrityZone = IntegrityZone::query()->where('title', 'Zona Integritas')->firstOrFail();

    $this->actingAs(integrityZoneCrudAdmin())
        ->put("/admin/integrity-zones/{$createdIntegrityZone->id}", integrityZonePayload([
            'title' => 'Zona Integritas Diperbarui',
            'sort_order' => 0,
        ]))
        ->assertRedirect('/admin/integrity-zones');

    expect($createdIntegrityZone->refresh()->title)->toBe('Zona Integritas Diperbarui')
        ->and($createdIntegrityZone->sort_order)->toBe(0);

    $this->actingAs(integrityZoneCrudAdmin())
        ->delete("/admin/integrity-zones/{$createdIntegrityZone->id}")
        ->assertRedirect('/admin/integrity-zones');

    $this->assertModelMissing($createdIntegrityZone);
});
