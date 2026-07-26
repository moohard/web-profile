<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Pelacak kunjungan first-party ramah privasi untuk halaman publik.
 * Tidak menyimpan IP/UA mentah — hanya hash harian non-reversibel untuk
 * dedup pengunjung unik; hash dihapus otomatis oleh retention:prune.
 * Berjalan di terminate() agar tidak menambah latensi respons.
 */
class TrackVisit
{
    private const BOT_PATTERN = '/bot|crawl|spider|slurp|curl|wget|python|httpclient|headless|lighthouse|facebookexternalhit|preview/i';

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        try {
            if (! $this->shouldTrack($request, $response)) {
                return;
            }

            $today = now()->toDateString();
            $hash = hash('sha256', $today.'|'.$request->ip().'|'.(string) $request->userAgent().'|'.config('app.key'));

            $isNewVisitor = DB::table('visit_daily_visitors')->insertOrIgnore([
                'date' => $today,
                'visitor_hash' => $hash,
            ]) > 0;

            $updated = DB::table('visit_daily_stats')
                ->where('date', $today)
                ->update([
                    'views' => DB::raw('views + 1'),
                    'visitors' => DB::raw('visitors + '.($isNewVisitor ? 1 : 0)),
                ]);

            if ($updated === 0) {
                DB::table('visit_daily_stats')->insertOrIgnore([
                    'date' => $today,
                    'views' => 1,
                    'visitors' => $isNewVisitor ? 1 : 0,
                ]);
            }
        } catch (Throwable) {
            // Pelacakan tidak boleh pernah mengganggu respons pengunjung.
        }
    }

    private function shouldTrack(Request $request, Response $response): bool
    {
        if (! $request->isMethod('GET') || $response->getStatusCode() !== 200) {
            return false;
        }

        // Hanya pengunjung publik (bukan admin/editor yang sedang login).
        if ($request->user() !== null) {
            return false;
        }

        if ($request->is(
            'admin*', 'settings*', 'login', 'logout', 'register', 'user/*',
            'two-factor*', 'forgot-password*', 'reset-password*', 'passkeys*',
            'build/*', 'storage/*', 'up', 'sitemap.xml', 'robots.txt', 'feed', '.well-known/*',
        )) {
            return false;
        }

        $userAgent = (string) $request->userAgent();

        return $userAgent !== '' && preg_match(self::BOT_PATTERN, $userAgent) !== 1;
    }
}
