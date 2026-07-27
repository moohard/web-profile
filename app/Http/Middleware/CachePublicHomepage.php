<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

class CachePublicHomepage
{
    private const NONCE_PLACEHOLDER = '__CSP_NONCE__';

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->canCache($request)) {
            return $next($request);
        }

        $version = Cache::rememberForever('public_response.version', fn (): int => 1);
        $key = "public_response.home.{$version}.".app()->getLocale();
        $cached = Cache::get($key);
        $nonce = Vite::cspNonce() ?? '';

        if (is_string($cached)) {
            return response(str_replace(self::NONCE_PLACEHOLDER, $nonce, $cached))
                ->header('Content-Type', 'text/html; charset=UTF-8')
                ->header('X-Page-Cache', 'HIT');
        }

        $response = $next($request);

        if ($response->isSuccessful() && str_contains((string) $response->headers->get('Content-Type'), 'text/html')) {
            $content = $nonce === ''
                ? $response->getContent()
                : str_replace($nonce, self::NONCE_PLACEHOLDER, $response->getContent());

            Cache::put($key, $content, now()->addMinutes(5));
            $response->headers->set('X-Page-Cache', 'MISS');
        }

        return $response;
    }

    private function canCache(Request $request): bool
    {
        return $request->isMethod('GET')
            && ! $request->headers->has('X-Inertia')
            && $request->query() === []
            && $request->user() === null
            && ! $request->session()->has('errors')
            && ! $request->session()->has('inertia.flash_data')
            && ! $request->session()->has('toast')
            && ! $request->session()->has('success');
    }
}
