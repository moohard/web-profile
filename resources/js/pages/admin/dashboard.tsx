import { Head, Link } from '@inertiajs/react';
import {
    AlertCircle,
    Download,
    ExternalLink,
    FileEdit,
    FileText,
    Home,
    Images,
    LayoutTemplate,
    Mail,
    MessageSquareQuote,
    PenSquare,
    Star,
    Upload,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboard } from '@/routes/admin';
import {
    index as contactMessagesIndex,
    show as contactMessagesShow,
} from '@/routes/admin/contact-messages';
import { index as mediaIndex } from '@/routes/admin/media';
import { index as pagesIndex } from '@/routes/admin/pages';
import { edit as postsEdit, index as postsIndex } from '@/routes/admin/posts';
import { index as ratingsIndex } from '@/routes/admin/ratings';
import { index as testimonialsIndex } from '@/routes/admin/testimonials';
import { exportMethod as visitsExport } from '@/routes/admin/visits';

type DashboardStats = {
    posts: number;
    pages: number | null;
    media: number | null;
    contactNew: number | null;
    testimonialsPending: number | null;
    ratingAverage: number | null;
    ratingTotal: number | null;
};

type DraftPost = {
    id: number;
    post_id: number;
    title: string;
    updated_at: string;
    edit_url?: string;
};

type NewContactMessage = {
    id: number;
    name: string;
    subject: string | null;
    created_at: string;
    detail_url?: string;
};

type QuickAction = {
    key: string;
    label: string;
    description: string;
    href: string;
    external: boolean;
};

type AttentionItem = {
    key: string;
    label: string;
    count: number;
    href: string;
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

const QUICK_ACTION_ICONS: Record<string, LucideIcon> = {
    write_news: PenSquare,
    manage_homepage: Home,
    upload_media: Upload,
    view_site: ExternalLink,
};

/**
 * Bangun kartu statistik sesuai data yang diizinkan oleh backend.
 * Kartu dengan nilai null (tidak berhak diakses role aktif) tidak dirender.
 */
function buildStatCards(stats: DashboardStats): StatCard[] {
    const cards: StatCard[] = [
        {
            title: 'Konten',
            value: String(stats.posts),
            hint: 'Total artikel & berita',
            href: postsIndex().url,
            icon: FileText,
        },
    ];

    if (stats.pages !== null) {
        cards.push({
            title: 'Halaman',
            value: String(stats.pages),
            hint: 'Total halaman statis',
            href: pagesIndex().url,
            icon: LayoutTemplate,
        });
    }

    if (stats.media !== null) {
        cards.push({
            title: 'Media',
            value: String(stats.media),
            hint: 'Total berkas media',
            href: mediaIndex().url,
            icon: Images,
        });
    }

    if (stats.contactNew !== null) {
        cards.push({
            title: 'Pesan baru',
            value: String(stats.contactNew),
            hint: 'Menunggu dibaca',
            href: contactMessagesIndex().url,
            icon: Mail,
        });
    }

    if (stats.testimonialsPending !== null) {
        cards.push({
            title: 'Testimoni menunggu',
            value: String(stats.testimonialsPending),
            hint: 'Menunggu moderasi',
            href: testimonialsIndex().url,
            icon: MessageSquareQuote,
        });
    }

    if (stats.ratingTotal !== null) {
        cards.push({
            title: 'Penilaian rata-rata',
            value:
                stats.ratingAverage === null
                    ? '—'
                    : stats.ratingAverage.toFixed(1),
            hint: `${stats.ratingTotal} penilai`,
            href: ratingsIndex().url,
            icon: Star,
        });
    }

    return cards;
}

export default function AdminDashboard({
    stats,
    draftPosts,
    newContactMessages,
    quickActions = [],
    attentionItems = [],
    visits,
}: {
    stats: DashboardStats;
    draftPosts: DraftPost[];
    newContactMessages: NewContactMessage[] | null;
    quickActions?: QuickAction[];
    attentionItems?: AttentionItem[];
    visits: VisitStats | null;
}) {
    const statCards = buildStatCards(stats);

    return (
        <>
            <Head title="Dashboard" />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">Dashboard</h1>
                        <p className="text-sm text-muted-foreground">
                            Ringkasan pekerjaan harian dan status informasi
                            website instansi.
                        </p>
                    </div>
                </div>

                {quickActions.length > 0 && (
                    <section
                        aria-labelledby="quick-actions-heading"
                        data-testid="dashboard-quick-actions"
                        className="space-y-3"
                    >
                        <h2
                            id="quick-actions-heading"
                            className="text-sm font-medium text-muted-foreground"
                        >
                            Tindakan Cepat
                        </h2>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {quickActions.map((action) => {
                                const Icon =
                                    QUICK_ACTION_ICONS[action.key] ?? FileEdit;
                                const content = (
                                    <Card className="h-full transition-colors hover:border-foreground/30">
                                        <CardContent className="flex items-start gap-3 p-4">
                                            <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                                <Icon
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold">
                                                    {action.label}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {action.description}
                                                </p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );

                                return action.external ? (
                                    <a
                                        key={action.key}
                                        href={action.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {content}
                                    </a>
                                ) : (
                                    <Link
                                        key={action.key}
                                        href={action.href}
                                        className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {content}
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                {attentionItems.length > 0 && (
                    <Card data-testid="dashboard-attention">
                        <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
                            <div className="flex items-center gap-2">
                                <AlertCircle
                                    className="size-4 text-amber-600 dark:text-amber-400"
                                    aria-hidden="true"
                                />
                                <CardTitle className="text-base">
                                    Perlu Perhatian
                                </CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                {attentionItems.map((item) => (
                                    <Link
                                        key={item.key}
                                        href={item.href}
                                        className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        <span className="text-sm font-medium">
                                            {item.label}
                                        </span>
                                        <Badge
                                            variant={
                                                item.count > 0
                                                    ? 'default'
                                                    : 'secondary'
                                            }
                                        >
                                            {item.count}
                                        </Badge>
                                    </Link>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div
                    className={`grid gap-4 ${
                        newContactMessages !== null
                            ? 'md:grid-cols-2'
                            : 'md:grid-cols-1'
                    }`}
                >
                    <Card data-testid="dashboard-drafts">
                        <CardHeader>
                            <CardTitle>Draf terbaru</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {draftPosts.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada draf yang perlu dilanjutkan.
                                </p>
                            ) : (
                                <ul className="divide-y text-sm">
                                    {draftPosts.map((post) => {
                                        const editHref =
                                            post.edit_url ??
                                            postsEdit.url(post.post_id);

                                        return (
                                            <li
                                                key={post.id}
                                                className="py-2 first:pt-0 last:pb-0"
                                            >
                                                <Link
                                                    href={editHref}
                                                    className="flex items-center justify-between gap-2 rounded px-1 py-0.5 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                >
                                                    <span className="truncate font-medium">
                                                        {post.title}
                                                    </span>
                                                    <span className="shrink-0 text-xs text-primary">
                                                        Lanjutkan ubah
                                                    </span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    {newContactMessages !== null && (
                        <Card data-testid="dashboard-contacts">
                            <CardHeader>
                                <CardTitle>Pesan kontak baru</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {newContactMessages.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        Belum ada pesan baru.
                                    </p>
                                ) : (
                                    <ul className="divide-y text-sm">
                                        {newContactMessages.map((message) => {
                                            const detailHref =
                                                message.detail_url ??
                                                contactMessagesShow.url(
                                                    message.id,
                                                );

                                            return (
                                                <li
                                                    key={message.id}
                                                    className="py-2 first:pt-0 last:pb-0"
                                                >
                                                    <Link
                                                        href={detailHref}
                                                        className="flex items-center justify-between gap-2 rounded px-1 py-0.5 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                    >
                                                        <span className="truncate">
                                                            <span className="font-medium">
                                                                {message.name}
                                                            </span>
                                                            {message.subject
                                                                ? ` — ${message.subject}`
                                                                : ''}
                                                        </span>
                                                        <span className="shrink-0 text-xs text-primary">
                                                            Buka pesan
                                                        </span>
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>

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

                {visits !== null && <VisitStatsSection visits={visits} />}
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
