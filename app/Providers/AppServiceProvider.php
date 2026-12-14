<?php

namespace App\Providers;

use App\Enums\AiTask;
use App\Enums\UserRole;
use App\Models\AiConfig;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\Post;
use App\Models\Testimonial;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Media\SharedMediaPreserver;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Throwable;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(AiClient::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureAiRuntime();

        // Mode code editor halaman hanya untuk Admin
        Gate::define('use-page-code-mode', function (User $user): bool {
            return $user->hasRole(UserRole::Admin->value);
        });

        $this->configureRateLimiting();
        $this->configureAuthActivityLog();
        $this->configureSharedMediaPreservation();
    }

    /**
     * Berkas terikat model yang URL-nya dipakai ulang di tempat lain tidak
     * boleh ikut hilang saat model pemiliknya dihapus permanen. Listener
     * didaftarkan lewat nama event agar berjalan sebelum trait
     * InteractsWithMedia menghapus media pada event deleting Testimonial/
     * MediaLibraryItem; untuk Post/Page event forceDeleting mendahului
     * penghapusan media (soft delete tidak menyentuh media).
     */
    protected function configureSharedMediaPreservation(): void
    {
        $actorId = static fn (): ?int => auth()->id() !== null ? (int) auth()->id() : null;

        Event::listen(
            'eloquent.forceDeleting: '.Post::class,
            fn (Post $post) => app(SharedMediaPreserver::class)
                ->preserveForDeletingParent($post, $post->author_id ?? $actorId()),
        );

        Event::listen(
            'eloquent.forceDeleting: '.Page::class,
            fn (Page $page) => app(SharedMediaPreserver::class)
                ->preserveForDeletingParent($page, $actorId()),
        );

        Event::listen(
            'eloquent.deleting: '.Testimonial::class,
            fn (Testimonial $testimonial) => app(SharedMediaPreserver::class)
                ->preserveForDeletingParent($testimonial, $actorId()),
        );

        Event::listen(
            'eloquent.deleting: '.MediaLibraryItem::class,
            fn (MediaLibraryItem $item) => app(SharedMediaPreserver::class)
                ->preserveForDeletingParent($item, $item->uploaded_by),
        );
    }

    /**
     * Catat login/logout ke audit log (log_name `auth`).
     */
    protected function configureAuthActivityLog(): void
    {
        Event::listen(Login::class, function (Login $event): void {
            if ($event->user instanceof User) {
                activity('auth')->causedBy($event->user)->event('login')->log('login');
            }
        });

        Event::listen(Logout::class, function (Logout $event): void {
            if ($event->user instanceof User) {
                activity('auth')->causedBy($event->user)->event('logout')->log('logout');
            }
        });
    }

    /**
     * Override config ai.php runtime dari AiConfig Translation yang aktif.
     * Multi-provider per-task paralel ditangani di fase fitur.
     */
    protected function configureAiRuntime(): void
    {
        try {
            if (! Schema::hasTable('ai_configs')) {
                return;
            }

            $translation = AiConfig::resolve(AiTask::Translation);

            if ($translation === null) {
                return;
            }

            // Key config SDK: `url` (bukan base_url).
            config([
                'ai.providers.openai.key' => $translation->api_key ?? config('ai.providers.openai.key'),
                'ai.providers.openai.url' => $translation->base_url ?? config('ai.providers.openai.url'),
                'ai.default' => 'openai',
            ]);
        } catch (Throwable) {
            // DB belum siap (migrate, install, package discovery).
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        if (app()->environment('local') && str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        Date::use(CarbonImmutable::class);

        // Semua request HTTP server-side menolak redirect agar host yang sudah
        // divalidasi tidak dapat mengalihkan koneksi ke metadata/private IP.
        Http::globalOptions([
            'allow_redirects' => false,
            'connect_timeout' => 10,
        ]);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * Daftarkan named rate limiter terpisah untuk endpoint interaksi publik.
     *
     * Batas TERKUNCI dari plan (bukan PRD): contact 5/menit, testimonial & rating 3/menit per-IP.
     * Dipisah sepenuhnya dari limiter Fortify (login, two-factor, passkeys) dan throttle inline AI.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('contact-submit', function (Request $request) {
            return Limit::perMinute(5)->by($request->ip());
        });

        RateLimiter::for('testimonial-submit', function (Request $request) {
            return Limit::perMinute(3)->by($request->ip());
        });

        RateLimiter::for('rating-submit', function (Request $request) {
            return Limit::perMinute(3)->by($request->ip());
        });

        RateLimiter::for('faq-chat', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('text-to-speech', function (Request $request) {
            return Limit::perMinute(5)->by($request->ip());
        });
    }
}
