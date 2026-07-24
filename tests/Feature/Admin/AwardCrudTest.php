<?php

declare(strict_types=1);

use App\Models\Award;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function awardCrudAdmin(): User
{
    return User::query()->where('email', config('admin.email'))->firstOrFail();
}

function awardPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Penghargaan Pelayanan Prima',
        'description' => 'Penghargaan atas pelayanan publik.',
        'image_path' => '/storage/media/award.jpg',
        'year' => 2026,
        'link' => '/penghargaan/pelayanan-prima',
        'sort_order' => 1,
    ], $overrides);
}

it('tamu diarahkan ke login saat mengakses penghargaan', function (): void {
    $this->get('/admin/awards')->assertRedirect('/login');
});

it('pengguna tanpa izin tidak dapat mengakses penghargaan', function (): void {
    $this->actingAs(User::factory()->create())
        ->get('/admin/awards')
        ->assertForbidden();
});

it('admin dapat mengelola penghargaan', function (): void {
    Award::factory()->create(['sort_order' => 2]);

    $this->actingAs(awardCrudAdmin())
        ->get('/admin/awards')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/awards/index')
            ->has('awards')
        );

    $this->actingAs(awardCrudAdmin())
        ->post('/admin/awards', awardPayload())
        ->assertRedirect('/admin/awards');

    $createdAward = Award::query()->where('title', 'Penghargaan Pelayanan Prima')->firstOrFail();

    $this->actingAs(awardCrudAdmin())
        ->put("/admin/awards/{$createdAward->id}", awardPayload([
            'title' => 'Penghargaan Diperbarui',
            'sort_order' => 0,
        ]))
        ->assertRedirect('/admin/awards');

    expect($createdAward->refresh()->title)->toBe('Penghargaan Diperbarui')
        ->and($createdAward->sort_order)->toBe(0);

    $this->actingAs(awardCrudAdmin())
        ->delete("/admin/awards/{$createdAward->id}")
        ->assertRedirect('/admin/awards');

    $this->assertModelMissing($createdAward);
});
