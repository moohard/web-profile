<?php

declare(strict_types=1);

use App\Services\Ai\NineRouterTextToSpeechClient;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    config([
        'services.nine_router_tts.base_url' => 'https://example.com/v1',
        'services.nine_router_tts.key' => 'tts-secret',
        'services.nine_router_tts.timeout' => 30,
        'security.outbound_https_hosts' => ['example.com'],
    ]);

    Http::preventStrayRequests();
});

it('mengirim payload input saja ke endpoint speech dengan bearer token', function () {
    Http::fake([
        'example.com/v1/audio/speech' => Http::response('mp3-bytes', 200, [
            'Content-Type' => 'audio/mpeg',
        ]),
    ]);

    $audio = app(NineRouterTextToSpeechClient::class)->synthesize('Halo dunia');

    expect($audio)->toBe([
        'content' => 'mp3-bytes',
        'mime_type' => 'audio/mpeg',
    ]);

    Http::assertSent(function ($request): bool {
        return $request->url() === 'https://example.com/v1/audio/speech'
            && $request->hasHeader('Authorization', 'Bearer tts-secret')
            && $request->data() === ['input' => 'Halo dunia']
            && ! array_key_exists('model', $request->data());
    });
});

it('menambahkan prefix v1 bila base URL hanya berisi host', function () {
    config(['services.nine_router_tts.base_url' => 'https://example.com']);
    Http::fake([
        'example.com/v1/audio/speech' => Http::response('mp3-bytes', 200, [
            'Content-Type' => 'audio/mp3; charset=binary',
        ]),
    ]);

    app(NineRouterTextToSpeechClient::class)->synthesize('Halo');

    Http::assertSent(fn ($request): bool => $request->url() === 'https://example.com/v1/audio/speech');
});

it('menolak respons upstream gagal, kosong, atau bukan audio MP3', function (array $response) {
    Http::fake([
        '*' => Http::response($response['body'], $response['status'], [
            'Content-Type' => $response['content_type'],
        ]),
    ]);

    app(NineRouterTextToSpeechClient::class)->synthesize('Halo');
})->with([
    'HTTP error' => [[
        'body' => '{"error":"failed"}',
        'status' => 500,
        'content_type' => 'application/json',
    ]],
    'redirect ditolak' => [[
        'body' => '',
        'status' => 302,
        'content_type' => 'text/html',
    ]],
    'audio kosong' => [[
        'body' => '',
        'status' => 200,
        'content_type' => 'audio/mpeg',
    ]],
    'MIME tidak valid' => [[
        'body' => '<html>error</html>',
        'status' => 200,
        'content_type' => 'text/html',
    ]],
])->throws(RuntimeException::class);

it('menolak URL upstream yang tidak aman sebelum mengirim request', function (string $url) {
    config(['services.nine_router_tts.base_url' => $url]);
    Http::fake();

    try {
        app(NineRouterTextToSpeechClient::class)->synthesize('Halo');
    } finally {
        Http::assertNothingSent();
    }
})->with([
    'HTTP' => 'http://example.com/v1',
    'host tidak masuk allowlist' => 'https://not-allowed.example/v1',
])->throws(RuntimeException::class);

it('menolak konfigurasi URL atau key yang kosong', function (string $field) {
    config(["services.nine_router_tts.{$field}" => '']);

    app(NineRouterTextToSpeechClient::class)->synthesize('Halo');
})->with(['base_url', 'key'])->throws(RuntimeException::class);
