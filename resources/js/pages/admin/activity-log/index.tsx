import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard } from '@/routes/admin';
import activityLog from '@/routes/admin/activity-log';

type ActivityRow = {
    id: number;
    event: string | null;
    log_name: string | null;
    description: string | null;
    subject_type: string | null;
    subject_id: number | null;
    causer: string | null;
    attributes: Record<string, unknown>;
    old: Record<string, unknown>;
    created_at: string | null;
};

type Paginated<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
};

type Filters = {
    causer: number | null;
    subject: string | null;
    event: string | null;
};

const EVENT_LABELS: Record<string, string> = {
    created: 'Dibuat',
    updated: 'Diubah',
    deleted: 'Dihapus',
    restored: 'Dipulihkan',
    login: 'Masuk',
    logout: 'Keluar',
};

const SUBJECT_LABELS: Record<string, string> = {
    Post: 'Post',
    PostTranslation: 'Terjemahan post',
    Page: 'Halaman',
    PageTranslation: 'Terjemahan halaman',
    Menu: 'Menu',
    MenuItem: 'Item menu',
    MenuItemTranslation: 'Terjemahan item menu',
    Widget: 'Widget',
    WidgetPlacement: 'Penempatan widget',
    WidgetTranslation: 'Terjemahan widget',
    ContentType: 'Jenis konten',
    ContentTypeTranslation: 'Terjemahan jenis konten',
    Category: 'Kategori',
    CategoryTranslation: 'Terjemahan kategori',
    Tag: 'Tag',
    TagTranslation: 'Terjemahan tag',
    Gallery: 'Galeri',
    GalleryTranslation: 'Terjemahan galeri',
    GalleryImage: 'Gambar galeri',
    GalleryImageTranslation: 'Terjemahan gambar galeri',
    Testimonial: 'Testimoni',
    ContactMessage: 'Pesan kontak',
    User: 'Pengguna',
    HomepageLink: 'Konten beranda',
    Language: 'Bahasa',
    WritingStyle: 'Gaya bahasa',
    RatingCriterion: 'Kriteria penilaian',
    RatingCriterionTranslation: 'Terjemahan kriteria',
    AiConfig: 'Konfigurasi AI',
    Award: 'Penghargaan',
    Innovation: 'Inovasi',
    IntegrityZone: 'Zona integritas',
    SettingTranslation: 'Teks pengaturan',
};

function eventVariant(
    event: string | null,
): 'default' | 'secondary' | 'destructive' | 'outline' {
    switch (event) {
        case 'created':
            return 'default';
        case 'deleted':
            return 'destructive';
        case 'updated':
            return 'secondary';
        default:
            return 'outline';
    }
}

function formatValue(value: unknown): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    const text =
        typeof value === 'object' ? JSON.stringify(value) : String(value);

    return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

function formatTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function ChangeList({ row }: { row: ActivityRow }) {
    const keys = Array.from(
        new Set([...Object.keys(row.old), ...Object.keys(row.attributes)]),
    );

    if (keys.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    return (
        <details data-testid={`activity-changes-${row.id}`}>
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                {keys.length} field
            </summary>
            <dl className="mt-2 space-y-1.5 text-xs">
                {keys.map((key) => (
                    <div key={key} className="grid gap-0.5">
                        <dt className="font-medium">{key}</dt>
                        <dd className="text-muted-foreground">
                            {row.event === 'updated' && (
                                <>
                                    <span className="line-through opacity-70">
                                        {formatValue(row.old[key])}
                                    </span>{' '}
                                    →{' '}
                                </>
                            )}
                            {formatValue(row.attributes[key])}
                        </dd>
                    </div>
                ))}
            </dl>
        </details>
    );
}

export default function ActivityLogIndex({
    activities,
    users,
    subjects,
    events,
    filters,
}: {
    activities: Paginated<ActivityRow>;
    users: { id: number; name: string }[];
    subjects: { value: string; label: string }[];
    events: string[];
    filters: Filters;
}) {
    const [loading, setLoading] = useState(false);

    function applyFilters(next: Partial<Filters>) {
        const causer = next.causer !== undefined ? next.causer : filters.causer;
        const subject =
            next.subject !== undefined ? next.subject : filters.subject;
        const event = next.event !== undefined ? next.event : filters.event;
        const query: Record<string, string> = {};

        if (causer) {
            query.causer = String(causer);
        }

        if (subject) {
            query.subject = subject;
        }

        if (event) {
            query.event = event;
        }

        router.get(activityLog.index.url({ query }), undefined, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    }

    const columns: DataTableColumn<ActivityRow>[] = [
        {
            key: 'time',
            header: 'Waktu',
            render: (row) => (
                <span className="text-sm whitespace-nowrap">
                    {formatTime(row.created_at)}
                </span>
            ),
        },
        {
            key: 'causer',
            header: 'Pengguna',
            render: (row) => row.causer ?? '—',
        },
        {
            key: 'event',
            header: 'Aksi',
            render: (row) => (
                <Badge variant={eventVariant(row.event)}>
                    {EVENT_LABELS[row.event ?? ''] ?? row.event ?? '—'}
                </Badge>
            ),
        },
        {
            key: 'subject',
            header: 'Objek',
            render: (row) =>
                row.subject_type ? (
                    <span className="text-sm">
                        {SUBJECT_LABELS[row.subject_type] ?? row.subject_type}
                        {row.subject_id !== null && (
                            <span className="text-muted-foreground">
                                {' '}
                                #{row.subject_id}
                            </span>
                        )}
                    </span>
                ) : (
                    <span className="text-sm text-muted-foreground">
                        {row.log_name === 'auth' ? 'Autentikasi' : '—'}
                    </span>
                ),
        },
        {
            key: 'changes',
            header: 'Perubahan',
            render: (row) => <ChangeList row={row} />,
        },
    ];

    return (
        <>
            <Head title="Log Aktivitas" />
            <div className="space-y-6 p-6" data-testid="activity-log-page">
                <div>
                    <h1 className="text-2xl font-semibold">Log Aktivitas</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Jejak audit: siapa mengubah apa dan kapan di seluruh
                        modul admin.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <Select
                        value={filters.causer ? String(filters.causer) : 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                causer: value === 'all' ? null : Number(value),
                            })
                        }
                    >
                        <SelectTrigger
                            className="w-48"
                            data-testid="activity-filter-causer"
                        >
                            <SelectValue placeholder="Semua pengguna" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua pengguna</SelectItem>
                            {users.map((user) => (
                                <SelectItem
                                    key={user.id}
                                    value={String(user.id)}
                                >
                                    {user.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.subject ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                subject: value === 'all' ? null : value,
                            })
                        }
                    >
                        <SelectTrigger
                            className="w-52"
                            data-testid="activity-filter-subject"
                        >
                            <SelectValue placeholder="Semua objek" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua objek</SelectItem>
                            {subjects.map((subject) => (
                                <SelectItem
                                    key={subject.value}
                                    value={subject.value}
                                >
                                    {SUBJECT_LABELS[subject.label] ??
                                        subject.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.event ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                event: value === 'all' ? null : value,
                            })
                        }
                    >
                        <SelectTrigger
                            className="w-44"
                            data-testid="activity-filter-event"
                        >
                            <SelectValue placeholder="Semua aksi" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua aksi</SelectItem>
                            {events.map((event) => (
                                <SelectItem key={event} value={event}>
                                    {EVENT_LABELS[event] ?? event}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div
                    aria-busy={loading}
                    className={loading ? 'opacity-60' : undefined}
                >
                    <DataTable
                        columns={columns}
                        data={activities.data}
                        rowKey={(row) => row.id}
                        emptyMessage="Belum ada aktivitas tercatat."
                    />
                </div>

                {activities.last_page > 1 && (
                    <nav
                        aria-label="Pagination log aktivitas"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {activities.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    preserveState
                                    preserveScroll
                                    onStart={() => setLoading(true)}
                                    onFinish={() => setLoading(false)}
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                    className={`rounded-md border px-3 py-2 text-sm ${
                                        link.active
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted'
                                    }`}
                                >
                                    {link.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')}
                                </Link>
                            ) : (
                                <span
                                    key={`${link.label}-${index}`}
                                    className="rounded-md border px-3 py-2 text-sm text-muted-foreground opacity-50"
                                >
                                    {link.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')}
                                </span>
                            ),
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}

ActivityLogIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Log Aktivitas',
            href: activityLog.index(),
        },
    ],
};
