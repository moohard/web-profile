<?php

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Http\Request;

beforeEach(function () {
    $this->seed();
});

it('respons web memuat header keamanan dasar', function () {
    $response = $this->get('/');

    $response->assertHeader('X-Content-Type-Options', 'nosniff');
    $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    $response->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    $response->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');
    $response->assertHeader('Cross-Origin-Resource-Policy', 'same-site');
});

it('CSP dikirim dengan nonce dan directive inti', function () {
    $response = $this->get('/');

    $csp = $response->headers->get('Content-Security-Policy');

    expect($csp)->toContain("default-src 'self'")
        ->toContain("'nonce-")
        ->toMatch("/media-src 'self'[^;]* blob: https:/")
        ->toContain("object-src 'none'")
        ->toContain("frame-ancestors 'self'")
        ->toContain('https://challenges.cloudflare.com');
});

it('CSP bisa dimatikan lewat config', function () {
    config(['security.csp_enabled' => false]);

    $this->get('/')
        ->assertHeaderMissing('Content-Security-Policy');
});

it('HSTS hanya dikirim pada request HTTPS', function () {
    config(['security.hsts_enabled' => true]);

    $middleware = app(SecurityHeaders::class);
    $next = fn () => response('OK');

    $httpResponse = $middleware->handle(Request::create('http://localhost/'), $next);
    $httpsResponse = $middleware->handle(Request::create('https://localhost/'), $next);

    expect($httpResponse->headers->has('Strict-Transport-Security'))->toBeFalse()
        ->and($httpsResponse->headers->get('Strict-Transport-Security'))
        ->toBe('max-age=31536000; includeSubDomains; preload');
});
