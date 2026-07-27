<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RequireAdminTwoFactor;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\TrackVisit;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            // Group admin: session web + auth + verified + permission access-admin
            Route::middleware(['web', 'auth', 'verified', 'permission:access-admin', RequireAdminTwoFactor::class])
                ->prefix('admin')
                ->name('admin.')
                ->group(base_path('routes/admin.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Aplikasi berjalan di belakang reverse proxy (Cloudflare Tunnel / Coolify /
        // Kubernetes ingress). Percayai header X-Forwarded-* agar URL yang dihasilkan
        // tetap HTTPS — tanpa ini, request HTTPS di-terminate di proxy dilihat sebagai
        // HTTP oleh app, sehingga asset URL ter-generate sebagai http:// → mixed content.
        // Batasi daftar proxy lewat TRUSTED_PROXIES (diisi otomatis oleh
        // deploy/security/prepare-runtime-env.sh); fallback '*' menjaga deployment
        // yang belum menyetel variabel tersebut tetap menghasilkan URL HTTPS.
        // env() dipakai di sini karena container config belum ter-bind saat callback
        // middleware dijalankan (afterResolving HttpKernel, sebelum bootstrap).
        // @phpstan-ignore larastan.noEnvCallsOutsideOfConfig
        $trustedProxiesEnv = (string) env('TRUSTED_PROXIES');

        $trustedProxies = array_values(array_filter(array_map('trim', explode(',', $trustedProxiesEnv))));

        $middleware->trustProxies(at: $trustedProxies === [] ? '*' : $trustedProxies);

        $middleware->trustHosts(at: fn (): array => [
            '^'.preg_quote((string) parse_url((string) config('app.url'), PHP_URL_HOST), '/').'$',
        ]);

        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            SetLocale::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            SecurityHeaders::class,
            TrackVisit::class,
        ]);

        // Alias middleware Spatie Permission (v8) + locale i18n
        $middleware->alias([
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
            'set_locale' => SetLocale::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
