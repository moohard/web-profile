<?php

declare(strict_types=1);

use App\Models\Innovation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function innovationCrudAdmin(): User
{
    return User::query()->where('email', config('admin.email'))->firstOrFail();
}

function innovationPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Layanan Inovatif',
        'icon' => 'Lightbulb',
        'link' => '/layanan/inovatif',
        'sort_order' => 1,
    ], $overrides);
}

it('tamu diarahkan ke login saat mengakses inovasi', function (): void {
    $this->get('/admin/innovations')->assertRedirect('/login');
});

it('pengguna tanpa izin tidak dapat mengakses inovasi', function (): void {
    $this->actingAs(User::factory()->create())
        ->get('/admin/innovations')
        ->assertForbidden();
});

it('admin dapat mengelola inovasi', function (): void {
    Innovation::factory()->create(['sort_order' => 2]);

    $this->actingAs(innovationCrudAdmin())
        ->get('/admin/innovations')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/innovations/index')
            ->has('innovations')
        );

    $this->actingAs(innovationCrudAdmin())
        ->post('/admin/innovations', innovationPayload())
        ->assertRedirect('/admin/innovations');

    $createdInnovation = Innovation::query()->where('title', 'Layanan Inovatif')->firstOrFail();

    $this->actingAs(innovationCrudAdmin())
        ->put("/admin/innovations/{$createdInnovation->id}", innovationPayload([
            'title' => 'Layanan Inovatif Diperbarui',
            'sort_order' => 0,
        ]))
        ->assertRedirect('/admin/innovations');

    expect($createdInnovation->refresh()->title)->toBe('Layanan Inovatif Diperbarui')
        ->and($createdInnovation->sort_order)->toBe(0);

    $this->actingAs(innovationCrudAdmin())
        ->delete("/admin/innovations/{$createdInnovation->id}")
        ->assertRedirect('/admin/innovations');

    $this->assertModelMissing($createdInnovation);
});
