<?php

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
    $this->get('http://localhost/')
        ->assertHeaderMissing('Strict-Transport-Security');

    $this->get('https://localhost/')
        ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
});
