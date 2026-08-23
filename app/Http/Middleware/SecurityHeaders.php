<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Security headers untuk seluruh respons web: CSP (nonce untuk inline script),
 * HSTS, dan header pengeras lainnya. CSP dimatikan saat Vite dev server (hot) aktif.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $cspEnabled = config('security.csp_enabled') && ! Vite::isRunningHot();

        if ($cspEnabled) {
            Vite::useCspNonce();
        }

        $response = $next($request);
        $headers = $response->headers;

        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('X-Frame-Options', 'SAMEORIGIN');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $headers->set('X-Permitted-Cross-Domain-Policies', 'none');
        $headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $headers->set('Cross-Origin-Resource-Policy', 'same-site');

        if (config('security.hsts_enabled') && $request->isSecure()) {
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
        }

        if ($cspEnabled) {
            $headers->set('Content-Security-Policy', $this->contentSecurityPolicy());
        }

        return $response;
    }

    private function contentSecurityPolicy(): string
    {
        // Origin aset bisa berbeda dari origin request (ASSET_URL/CDN).
        $assetOrigin = $this->assetOrigin();
        $self = trim("'self' ".$assetOrigin);
        $nonce = Vite::cspNonce();
        $turnstile = 'https://challenges.cloudflare.com';

        $directives = [
            "default-src 'self'",
            "script-src {$self} 'nonce-{$nonce}' {$turnstile}",
            "style-src {$self} 'unsafe-inline'",
            "img-src {$self} data: blob: https:",
            "font-src {$self} data:",
            "connect-src {$self} {$turnstile}",
            "frame-src 'self' {$turnstile} https://www.google.com https://maps.google.com https://www.youtube.com https://www.youtube-nocookie.com",
            "media-src {$self} blob: https:",
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'",
        ];

        return implode('; ', $directives);
    }

    private function assetOrigin(): string
    {
        $assetUrl = (string) config('app.asset_url', '');

        if ($assetUrl === '') {
            return '';
        }

        $parts = parse_url($assetUrl);

        if (! isset($parts['host'])) {
            return '';
        }

        return ($parts['scheme'] ?? 'https').'://'.$parts['host']
            .(isset($parts['port']) ? ':'.$parts['port'] : '');
    }
}
