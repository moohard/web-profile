<?php

declare(strict_types=1);

use App\Rules\SafeUrl;
use Illuminate\Support\Facades\Validator;

it('menerima path relatif dan URL web biasa', function (string $url) {
    expect(Validator::make(['url' => $url], ['url' => [new SafeUrl]])->passes())->toBeTrue();
})->with([
    '/layanan/informasi',
    'https://example.com/path?q=1',
    'http://example.com/path',
]);

it('menolak skema dan bentuk URL berbahaya', function (string $url) {
    expect(Validator::make(['url' => $url], ['url' => [new SafeUrl]])->fails())->toBeTrue();
})->with([
    'javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    '//evil.example/path',
    "/\\evil.example/path",
    "https://example.com\r\nX-Test: injected",
]);

it('menolak endpoint AI lokal atau non HTTPS', function (string $url) {
    $rule = new SafeUrl(allowRelative: false, publicHostOnly: true);

    expect(Validator::make(['url' => $url], ['url' => [$rule]])->fails())->toBeTrue();
})->with([
    'http://example.com/v1',
    'https://127.0.0.1/v1',
    'https://10.0.0.1/v1',
    'https://localhost/v1',
]);