<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Enums\ContactStatus;
use App\Enums\PostStatus;
use App\Enums\TestimonialStatus;
use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\Language;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class DashboardController extends Controller
{
    /**
     * Ringkasan admin: statistik, draft terbaru, dan pesan kontak baru.
     */
    public function index(): Response
    {
        $langId = Language::current()->id;

        $stats = [
            'posts' => Post::count(),
            'pages' => Page::count(),
            'media' => Media::count(),
            'contactNew' => ContactMessage::where('status', ContactStatus::New)->count(),
            'testimonialsPending' => Testimonial::where('status', TestimonialStatus::Pending)->count(),
            // Rata-rata seluruh skor kriteria; null bila belum ada penilai.
            'ratingAverage' => ($average = DB::table('rating_scores')->avg('score')) === null
                ? null
                : round((float) $average, 1),
            'ratingTotal' => DB::table('rating_scores')->distinct()->count('rating_id'),
        ];

        $draftPosts = PostTranslation::where('language_id', $langId)
            ->where('status', PostStatus::Draft)
            ->orderByDesc('updated_at')
            ->limit(5)
            ->get(['id', 'title', 'updated_at']);

        $newContactMessages = ContactMessage::where('status', ContactStatus::New)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get(['id', 'name', 'subject', 'created_at']);

        $visits = $this->visitStats();

        return Inertia::render('admin/dashboard', compact('stats', 'draftPosts', 'newContactMessages', 'visits'));
    }

    /**
     * Statistik kunjungan situs (bahan laporan keterbukaan informasi).
     *
     * @return array<string, mixed>
     */
    private function visitStats(): array
    {
        $today = now()->toDateString();
        $rows = DB::table('visit_daily_stats')
            ->where('date', '>=', now()->subMonths(11)->startOfMonth()->toDateString())
            ->orderBy('date')
            ->get(['date', 'views', 'visitors']);

        $sumSince = function (string $from) use ($rows): array {
            $filtered = $rows->filter(fn (object $row): bool => (string) $row->date >= $from);

            return [
                'views' => (int) $filtered->sum('views'),
                'visitors' => (int) $filtered->sum('visitors'),
            ];
        };

        $monthly = $rows
            ->groupBy(fn (object $row): string => substr((string) $row->date, 0, 7))
            ->map(fn ($group, string $month): array => [
                'month' => $month,
                'views' => (int) $group->sum('views'),
                'visitors' => (int) $group->sum('visitors'),
            ])
            ->sortKeysDesc()
            ->values()
            ->all();

        return [
            'today' => $sumSince($today),
            'last7' => $sumSince(now()->subDays(6)->toDateString()),
            'last30' => $sumSince(now()->subDays(29)->toDateString()),
            'totalViews' => (int) DB::table('visit_daily_stats')->sum('views'),
            'totalVisitors' => (int) DB::table('visit_daily_stats')->sum('visitors'),
            'monthly' => $monthly,
        ];
    }
}
