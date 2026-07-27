<?php

declare(strict_types=1);

use App\Support\PublicLayoutProps;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    Cache::flush();
});

it('meng-cache HTML homepage anonim dan tetap menjalankan middleware response', function (): void {
    $this->get('/')
        ->assertOk()
        ->assertHeader('X-Page-Cache', 'MISS')
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $this->get('/')
        ->assertOk()
        ->assertHeader('X-Page-Cache', 'HIT')
        ->assertHeader('X-Content-Type-Options', 'nosniff');
});

it('tidak memakai HTML cache untuk navigasi Inertia', function (): void {
    $this->get('/')->assertHeader('X-Page-Cache', 'MISS');

    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Requested-With' => 'XMLHttpRequest',
    ])->get('/')
        ->assertConflict()
        ->assertHeaderMissing('X-Page-Cache');
});

it('mengganti versi response cache saat cache publik diinvalidasi', function (): void {
    Cache::forever('public_response.version', 3);

    PublicLayoutProps::flushCache();

    expect(Cache::get('public_response.version'))->toBe(4);
});
