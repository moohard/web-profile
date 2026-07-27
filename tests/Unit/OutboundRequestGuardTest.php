<?php

declare(strict_types=1);

use App\Support\Security\OutboundRequestGuard;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    config(['security.outbound_https_hosts' => [
        'example.com',
        '127.0.0.1',
    ]]);
});

it('menolak URL yang hostnya tidak tercantum', function () {
    app(OutboundRequestGuard::class)->assertAllowedHttpsUrl('https://not-allowed.example/v1');
})->throws(RuntimeException::class, 'tidak tercantum dalam allowlist');

it('menolak HTTP dan kredensial pada URL', function (string $url) {
    app(OutboundRequestGuard::class)->assertAllowedHttpsUrl($url);
})->with([
    'http://example.com/v1',
    'https://user:password@example.com/v1',
])->throws(RuntimeException::class);

it('menolak host allowlist yang mengarah ke alamat private', function () {
    app(OutboundRequestGuard::class)->assertAllowedHttpsUrl('https://127.0.0.1/v1');
})->throws(RuntimeException::class, 'alamat non-publik');
