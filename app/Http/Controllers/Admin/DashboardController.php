<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Enums\ContactStatus;
use App\Enums\PostStatus;
use App\Enums\TestimonialStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\Language;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class DashboardController extends Controller
{
    /**
     * Ringkasan admin berbasis tugas dengan pembatasan data sesuai hak akses pengguna.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $langId = Language::current()->id;
        $activeLanguageIds = Language::active()->pluck('id')->all();
        $activeLanguageCount = max(1, count($activeLanguageIds));

        $authorScoped = UserRole::isAuthorScoped($user);
        $canViewPages = $user !== null && $user->can('pages.viewAny');
        $canViewMedia = $user !== null && $user->can('media.viewAny');
        $canViewContacts = $user !== null && $user->can('contact-messages.viewAny');
        $canViewTestimonials = $user !== null && $user->can('testimonials.viewAny');
        $canViewRatings = $user !== null && $user->can('ratings.viewAny');
        $canViewVisits = $user !== null && (
            $user->can('admin.access-system')
            || $user->can('admin.access-appearance')
            || $user->can('contact-messages.viewAny')
        );

        $scopedPostsQuery = Post::query()
            ->when($authorScoped, fn ($query) => $query->where('author_id', $user?->id));

        $postsCount = (clone $scopedPostsQuery)->count();
        $contactNewCount = $canViewContacts
            ? ContactMessage::query()->where('status', ContactStatus::New)->count()
            : null;
        $testimonialsPendingCount = $canViewTestimonials
            ? Testimonial::query()->where('status', TestimonialStatus::Pending)->count()
            : null;

        $ratingAverage = null;
        $ratingTotal = null;

        if ($canViewRatings) {
            $average = DB::table('rating_scores')->avg('score');
            $ratingAverage = $average === null ? null : round((float) $average, 1);
            $ratingTotal = DB::table('rating_scores')->distinct()->count('rating_id');
        }

        $stats = [
            'posts' => $postsCount,
            'pages' => $canViewPages ? Page::query()->count() : null,
            'media' => $canViewMedia ? Media::query()->count() : null,
            'contactNew' => $contactNewCount,
            'testimonialsPending' => $testimonialsPendingCount,
            'ratingAverage' => $ratingAverage,
            'ratingTotal' => $ratingTotal,
        ];

        $draftQuery = PostTranslation::query()
            ->where('language_id', $langId)
            ->where('status', PostStatus::Draft)
            ->whereHas('post', fn ($query) => $query->when(
                $authorScoped,
                fn ($subQuery) => $subQuery->where('author_id', $user?->id),
            ));

        $draftCount = (clone $draftQuery)->count();

        $draftPosts = $draftQuery
            ->orderByDesc('updated_at')
            ->limit(5)
            ->get(['id', 'post_id', 'title', 'updated_at'])
            ->map(fn (PostTranslation $translation): array => [
                'id' => $translation->id,
                'post_id' => $translation->post_id,
                'title' => $translation->title !== '' ? $translation->title : '(Tanpa judul)',
                'updated_at' => $translation->updated_at?->toIso8601String() ?? '',
                'edit_url' => route('admin.posts.edit', $translation->post_id),
            ])
            ->values()
            ->all();

        $newContactMessages = $canViewContacts
            ? ContactMessage::query()
                ->where('status', ContactStatus::New)
                ->orderByDesc('created_at')
                ->limit(5)
                ->get(['id', 'name', 'subject', 'created_at'])
                ->map(fn (ContactMessage $message): array => [
                    'id' => $message->id,
                    'name' => $message->name,
                    'subject' => $message->subject,
                    'created_at' => $message->created_at?->toIso8601String() ?? '',
                    'detail_url' => route('admin.contact-messages.show', $message->id),
                ])
                ->values()
                ->all()
            : null;

        $incompleteTranslationsCount = $activeLanguageCount > 1
            ? (clone $scopedPostsQuery)
                ->whereHas(
                    'translations',
                    fn ($query) => $query->whereIn('language_id', $activeLanguageIds),
                    '<',
                    $activeLanguageCount,
                )
                ->count()
            : 0;

        $quickActions = $this->buildQuickActions($user);
        $attentionItems = $this->buildAttentionItems(
            draftCount: $draftCount,
            incompleteTranslationsCount: $incompleteTranslationsCount,
            contactNewCount: $contactNewCount,
            testimonialsPendingCount: $testimonialsPendingCount,
        );

        $visits = $canViewVisits ? $this->visitStats() : null;

        return Inertia::render('admin/dashboard', [
            'stats' => $stats,
            'draftPosts' => $draftPosts,
            'newContactMessages' => $newContactMessages,
            'quickActions' => $quickActions,
            'attentionItems' => $attentionItems,
            'visits' => $visits,
        ]);
    }

    /**
     * Daftar tindakan cepat harian berdasarkan izin pengguna aktif.
     *
     * @return list<array{key: string, label: string, description: string, href: string, external: bool}>
     */
    private function buildQuickActions(?User $user): array
    {
        $actions = [];

        if ($user !== null && $user->can('posts.create')) {
            $actions[] = [
                'key' => 'write_news',
                'label' => 'Tulis berita',
                'description' => 'Buat berita atau pengumuman baru',
                'href' => route('admin.posts.create', ['type' => 'berita']),
                'external' => false,
            ];
        }

        if ($user !== null && $user->can('admin.access-appearance')) {
            $actions[] = [
                'key' => 'manage_homepage',
                'label' => 'Ubah beranda',
                'description' => 'Atur banner, layanan cepat, dan bagian halaman depan',
                'href' => url('/admin/homepage'),
                'external' => false,
            ];
        }

        if ($user !== null && $user->can('media.create')) {
            $actions[] = [
                'key' => 'upload_media',
                'label' => 'Unggah media',
                'description' => 'Tambahkan foto atau dokumen PDF ke pustaka',
                'href' => route('admin.media.index'),
                'external' => false,
            ];
        }

        $actions[] = [
            'key' => 'view_site',
            'label' => 'Lihat website',
            'description' => 'Buka tampilan publik website instansi',
            'href' => url('/'),
            'external' => true,
        ];

        return $actions;
    }

    /**
     * Daftar pekerjaan yang memerlukan perhatian sesuai hak akses pengguna.
     *
     * @return list<array{key: string, label: string, count: int, href: string}>
     */
    private function buildAttentionItems(
        int $draftCount,
        int $incompleteTranslationsCount,
        ?int $contactNewCount,
        ?int $testimonialsPendingCount,
    ): array {
        $items = [
            [
                'key' => 'drafts',
                'label' => 'Draf belum terbit',
                'count' => $draftCount,
                'href' => route('admin.posts.index', ['status' => PostStatus::Draft->value]),
            ],
            [
                'key' => 'incomplete_translations',
                'label' => 'Terjemahan belum lengkap',
                'count' => $incompleteTranslationsCount,
                'href' => route('admin.posts.index', ['translation' => 'incomplete']),
            ],
        ];

        if ($contactNewCount !== null) {
            $items[] = [
                'key' => 'new_contacts',
                'label' => 'Pesan kontak baru',
                'count' => $contactNewCount,
                'href' => route('admin.contact-messages.index'),
            ];
        }

        if ($testimonialsPendingCount !== null) {
            $items[] = [
                'key' => 'pending_testimonials',
                'label' => 'Testimoni menunggu moderasi',
                'count' => $testimonialsPendingCount,
                'href' => route('admin.testimonials.index'),
            ];
        }

        return $items;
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
