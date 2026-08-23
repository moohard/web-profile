<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    Cache::flush();
    RateLimiter::clear(md5('text-to-speech127.0.0.1'));

    config([
        'services.nine_router_tts.enabled' => true,
        'services.nine_router_tts.base_url' => 'https://example.com/v1',
        'services.nine_router_tts.key' => 'tts-secret',
        'services.nine_router_tts.cache_ttl' => 3600,
        'security.outbound_https_hosts' => ['example.com'],
    ]);

    Http::preventStrayRequests();
});

it('mengembalikan audio MP3 dan menggunakan cache pada request berikutnya', function () {
    Http::fake([
        'example.com/v1/audio/speech' => Http::response('mp3-bytes', 200, [
            'Content-Type' => 'audio/mpeg',
        ]),
    ]);

    $this->postJson(route('tts.store'), ['input' => "  Halo\n dunia  "])
        ->assertOk()
        ->assertHeader('content-type', 'audio/mpeg')
        ->assertHeader('cache-control', 'no-store, private')
        ->assertHeader('x-tts-cache', 'MISS')
        ->assertContent('mp3-bytes');

    $this->postJson(route('tts.store'), ['input' => 'Halo dunia'])
        ->assertOk()
        ->assertHeader('x-tts-cache', 'HIT')
        ->assertContent('mp3-bytes');

    expect(Storage::disk('local')->allFiles('tts'))->toHaveCount(1);
    Http::assertSentCount(1);
});

it('mengembalikan 503 saat natural TTS belum dikonfigurasi', function (array $config) {
    config($config);

    $this->postJson(route('tts.store'), ['input' => 'Halo'])
        ->assertServiceUnavailable()
        ->assertJson(['message' => 'Suara natural sedang tidak tersedia.']);
})->with([
    'disabled' => [['services.nine_router_tts.enabled' => false]],
    'URL kosong' => [['services.nine_router_tts.base_url' => '']],
    'key kosong' => [['services.nine_router_tts.key' => '']],
]);

it('memvalidasi input wajib dan batas panjang', function (array $payload) {
    $this->postJson(route('tts.store'), $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('input');
})->with([
    'kosong' => [['input' => '']],
    'terlalu panjang' => [['input' => str_repeat('a', 50001)]],
]);

it('mengembalikan error aman saat upstream gagal', function () {
    Http::fake([
        'example.com/v1/audio/speech' => Http::response(
            ['error' => 'upstream secret detail'],
            500,
            ['Content-Type' => 'application/json'],
        ),
    ]);

    $this->postJson(route('tts.store'), ['input' => 'Halo'])
        ->assertStatus(502)
        ->assertJson([
            'message' => 'Suara natural gagal dibuat. Gunakan suara perangkat.',
        ])
        ->assertDontSee('upstream secret detail');
});

it('membatasi lima request text-to-speech per menit per IP', function () {
    config(['services.nine_router_tts.enabled' => false]);

    for ($request = 0; $request < 5; $request++) {
        $this->postJson(route('tts.store'), ['input' => 'Halo'])
            ->assertServiceUnavailable();
    }

    $this->postJson(route('tts.store'), ['input' => 'Halo'])
        ->assertTooManyRequests();
});

it('membagikan availability natural TTS ke halaman publik', function () {
    $this->seed();

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('naturalTtsEnabled', true)->etc());
});
