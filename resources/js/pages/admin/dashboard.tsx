import { Head, Link } from '@inertiajs/react';
import {
    Download,
    FileText,
    Images,
    LayoutTemplate,
    Mail,
    MessageSquareQuote,
    Star,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboard } from '@/routes/admin';
import { index as contactMessagesIndex } from '@/routes/admin/contact-messages';
import { index as mediaIndex } from '@/routes/admin/media';
import { index as pagesIndex } from '@/routes/admin/pages';
import { index as postsIndex } from '@/routes/admin/posts';
import { index as ratingsIndex } from '@/routes/admin/ratings';
import { index as testimonialsIndex } from '@/routes/admin/testimonials';
import { exportMethod as visitsExport } from '@/routes/admin/visits';

type DashboardStats = {
    posts: number;
    pages: number;
    media: number;
    contactNew: number;
    testimonialsPending: number;
    ratingAverage: number | null;
    ratingTotal: number;
};

type DraftPost = {
    id: number;
    title: string;
    updated_at: string;
};

type NewContactMessage = {
    id: number;
    name: string;
    subject: string | null;
    created_at: string;
};

type VisitBucket = { views: number; visitors: number };

type VisitStats = {
    today: VisitBucket;
    last7: VisitBucket;
    last30: VisitBucket;
    totalViews: number;
    totalVisitors: number;
    monthly: { month: string; views: number; visitors: number }[];
};

type StatCard = {
    title: string;
    value: string;
    hint: string;
    href: string;
    icon: LucideIcon;
};

function buildStatCards(stats: DashboardStats): StatCard[] {
    return [
        {
            title: 'Konten',
            value: String(stats.posts),
            hint: 'Total artikel & berita',
            href: postsIndex().url,
            icon: FileText,
        },
        {
            title: 'Halaman',
            value: String(stats.pages),
            hint: 'Total halaman statis',
            href: pagesIndex().url,
            icon: LayoutTemplate,
        },
        {
            title: 'Media',
            value: String(stats.media),
            hint: 'Total berkas media',
            href: mediaIndex().url,
            icon: Images,
        },
        {
            title: 'Pesan baru',
            value: String(stats.contactNew),
            hint: 'Menunggu dibaca',
            href: contactMessagesIndex().url,
            icon: Mail,
        },
        {
            title: 'Testimoni pending',
            value: String(stats.testimonialsPending),
            hint: 'Menunggu moderasi',
            href: testimonialsIndex().url,
            icon: MessageSquareQuote,
        },
        {
            title: 'Rating rata-rata',
            value:
                stats.ratingAverage === null
                    ? '—'
                    : stats.ratingAverage.toFixed(1),
            hint: `${stats.ratingTotal} penilai`,
            href: ratingsIndex().url,
            icon: Star,
        },
    ];
}

export default function AdminDashboard({
    stats,
    draftPosts,
    newContactMessages,
    visits,
}: {
    stats: DashboardStats;
    draftPosts: DraftPost[];
    newContactMessages: NewContactMessage[];
    visits: VisitStats;
}) {
    const statCards = buildStatCards(stats);

    return (
        <>
            <Head title="Dashboard" />
            <div className="space-y-6 p-6">
                <h1 className="text-2xl font-semibold">Dashboard</h1>

                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                    {statCards.map((card) => (
                        <Link
                            key={card.title}
                            href={card.href}
                            className="block rounded-xl transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <Card className="h-full transition-colors hover:border-foreground/25">
                                <CardHeader className="flex-row items-center justify-between gap-2">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">
                                        {card.title}
                                    </CardTitle>
                                    <card.icon
                                        className="size-4 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                </CardHeader>
                                <CardContent>
                                    <p className="text-3xl font-bold">
                                        {card.value}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {card.hint}
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>
                    ))}
                </div>

                <VisitStatsSection visits={visits} />

                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Draft terbaru</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {draftPosts.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada draft.
                                </p>
                            ) : (
                                <ul className="space-y-1 text-sm">
                                    {draftPosts.map((post) => (
                                        <li key={post.id}>{post.title}</li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Pesan kontak baru</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {newContactMessages.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada pesan baru.
                                </p>
                            ) : (
                                <ul className="space-y-1 text-sm">
                                    {newContactMessages.map((message) => (
                                        <li key={message.id}>
                                            {message.name}
                                            {message.subject
                                                ? ` — ${message.subject}`
                                                : ''}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

AdminDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};

function formatMonth(month: string): string {
    const date = new Date(`${month}-01T00:00:00`);

    return Number.isNaN(date.getTime())
        ? month
        : date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function VisitStatsSection({ visits }: { visits: VisitStats }) {
    const buckets = [
        { label: 'Hari ini', ...visits.today },
        { label: '7 hari terakhir', ...visits.last7 },
        { label: '30 hari terakhir', ...visits.last30 },
        {
            label: 'Sejak pencatatan',
            visitors: visits.totalVisitors,
            views: visits.totalViews,
        },
    ];

    return (
        <Card data-testid="visit-stats">
            <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                    <CardTitle>Statistik Kunjungan</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Penghitungan first-party ramah privasi (tanpa cookie,
                        alamat IP tidak disimpan) — bahan laporan keterbukaan
                        informasi.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        data-testid="visit-export-button"
                    >
                        <a href={visitsExport().url}>
                            <Download className="size-4" aria-hidden="true" />
                            Unduh CSV
                        </a>
                    </Button>
                    <Users
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                    />
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {buckets.map((bucket) => (
                        <div
                            key={bucket.label}
                            className="rounded-lg border p-3"
                        >
                            <p className="text-xs text-muted-foreground">
                                {bucket.label}
                            </p>
                            <p className="mt-1 text-2xl font-bold">
                                {bucket.visitors.toLocaleString('id-ID')}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                pengunjung ·{' '}
                                {bucket.views.toLocaleString('id-ID')} tayangan
                            </p>
                        </div>
                    ))}
                </div>

                {visits.monthly.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Belum ada data kunjungan tercatat.
                    </p>
                ) : (
                    <table
                        className="w-full text-sm"
                        data-testid="visit-monthly-table"
                    >
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="py-2 font-medium">Bulan</th>
                                <th className="py-2 text-right font-medium">
                                    Pengunjung
                                </th>
                                <th className="py-2 text-right font-medium">
                                    Tayangan
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visits.monthly.map((row) => (
                                <tr
                                    key={row.month}
                                    className="border-b last:border-0"
                                >
                                    <td className="py-2">
                                        {formatMonth(row.month)}
                                    </td>
                                    <td className="py-2 text-right tabular-nums">
                                        {row.visitors.toLocaleString('id-ID')}
                                    </td>
                                    <td className="py-2 text-right tabular-nums">
                                        {row.views.toLocaleString('id-ID')}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </CardContent>
        </Card>
    );
}
