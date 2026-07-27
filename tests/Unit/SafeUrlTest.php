<?php

declare(strict_types=1);

use App\Rules\SafeUrl;

function safeUrlPasses(string $url, SafeUrl $rule): bool
{
    $failed = false;
    $rule->validate('url', $url, function () use (&$failed): void {
        $failed = true;
    });

    return ! $failed;
}

it('menerima path relatif dan URL web biasa', function (string $url) {
    expect(safeUrlPasses($url, new SafeUrl))->toBeTrue();
})->with([
    '/layanan/informasi',
    'https://example.com/path?q=1',
    'http://example.com/path',
]);

it('menolak skema dan bentuk URL berbahaya', function (string $url) {
    expect(safeUrlPasses($url, new SafeUrl))->toBeFalse();
})->with([
    'javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    '//evil.example/path',
    '/\\evil.example/path',
    'https://example.com'."\r\n".'X-Test: injected',
]);

it('menolak URL non-HTTPS saat requireHttps aktif', function () {
    $rule = new SafeUrl(allowRelative: false, requireHttps: true);

    expect(safeUrlPasses('http://example.com/survei', $rule))->toBeFalse()
        ->and(safeUrlPasses('https://example.com/survei', $rule))->toBeTrue();
});

it('tetap menerima path relatif saat requireHttps aktif', function () {
    $rule = new SafeUrl(requireHttps: true);

    expect(safeUrlPasses('/layanan/informasi', $rule))->toBeTrue()
        ->and(safeUrlPasses('http://example.com/layanan', $rule))->toBeFalse();
});

it('menolak endpoint AI lokal atau non HTTPS', function (string $url) {
    $rule = new SafeUrl(allowRelative: false, publicHostOnly: true);

    expect(safeUrlPasses($url, $rule))->toBeFalse();
})->with([
    'http://example.com/v1',
    'https://127.0.0.1/v1',
    'https://10.0.0.1/v1',
    'https://localhost/v1',
]);
