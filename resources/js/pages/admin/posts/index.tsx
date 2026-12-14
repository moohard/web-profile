import { Head, Link, router } from '@inertiajs/react';
import { Copy, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dashboard } from '@/routes/admin';
import postsRoutes, { index as postsIndex } from '@/routes/admin/posts';

type ContentTypeOption = {
    id: number;
    slug: string;
    name: string;
};

type CategoryOption = {
    id: number;
    name: string;
};

type PostLanguageStatus = {
    code: string;
    name: string;
    status: string | null;
    isScheduled?: boolean;
    published_at?: string | null;
};

type PostSummary = {
    id: number;
    title: string;
    typeName: string;
    typeSlug: string;
    status: string | null;
    statuses: PostLanguageStatus[];
    author: string;
    updated_at: string;
    editUrl: string;
    publicUrl?: string | null;
};

type Paginated<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
};

type Filters = {
    type: string | null;
    status: string | null;
    search?: string | null;
    category_id?: number | null;
    translation?: string | null;
    date_from?: string | null;
    date_to?: string | null;
};

function formatStatusLabel(statusItem: PostLanguageStatus): string {
    if (statusItem.isScheduled) {
        return 'Terjadwal';
    }

    if (statusItem.status === 'Published') {
        return 'Terbit';
    }

    if (statusItem.status === 'Draft') {
        return 'Draf';
    }

    return 'Belum ada';
}

export default function PostsIndex({
    posts,
    contentTypes,
    categories = [],
    filters,
}: {
    posts: Paginated<PostSummary>;
    contentTypes: ContentTypeOption[];
    categories?: CategoryOption[];
    filters: Filters;
}) {
    const [loading, setLoading] = useState(false);
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    const activeContentType = filters.type
        ? contentTypes.find((ct) => ct.slug === filters.type)
        : undefined;
    const screenTitle = activeContentType ? activeContentType.name : 'Konten';
    const createButtonLabel = activeContentType
        ? `Tambah ${activeContentType.name}`
        : 'Tambah konten';
    const createHref = activeContentType
        ? postsRoutes.create.url({ query: { type: activeContentType.slug } })
        : postsRoutes.create.url();

    function applyFilters(next: Partial<Filters>) {
        const merged: Filters = {
            type: next.type !== undefined ? next.type : filters.type,
            status: next.status !== undefined ? next.status : filters.status,
            search:
                next.search !== undefined
                    ? next.search
                    : (filters.search ?? null),
            category_id:
                next.category_id !== undefined
                    ? next.category_id
                    : (filters.category_id ?? null),
            translation:
                next.translation !== undefined
                    ? next.translation
                    : (filters.translation ?? null),
            date_from:
                next.date_from !== undefined
                    ? next.date_from
                    : (filters.date_from ?? null),
            date_to:
                next.date_to !== undefined
                    ? next.date_to
                    : (filters.date_to ?? null),
        };

        const query: Record<string, string> = {};

        if (merged.type) {
            query.type = merged.type;
        }

        if (merged.status) {
            query.status = merged.status;
        }

        if (merged.search) {
            query.search = merged.search;
        }

        if (merged.category_id) {
            query.category_id = String(merged.category_id);
        }

        if (merged.translation) {
            query.translation = merged.translation;
        }

        if (merged.date_from) {
            query.date_from = merged.date_from;
        }

        if (merged.date_to) {
            query.date_to = merged.date_to;
        }

        setSelectedIds([]);
        router.get(postsIndex.url({ query }), undefined, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    }

    function moveToTrash(post: PostSummary) {
        if (!confirm(`Pindahkan "${post.title}" ke sampah?`)) {
            return;
        }

        router.delete(postsRoutes.destroy.url(post.id), {
            preserveScroll: true,
        });
    }

    function duplicateAsDraft(post: PostSummary) {
        router.post(
            postsRoutes.duplicate.url(post.id),
            {},
            { preserveScroll: true },
        );
    }

    function bulkMoveToTrash() {
        if (selectedIds.length === 0) {
            return;
        }

        if (
            !confirm(
                `Pindahkan ${selectedIds.length} konten terpilih ke sampah?`,
            )
        ) {
            return;
        }

        router.post(
            postsRoutes.bulk.url(),
            { action: 'trash', ids: selectedIds },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedIds([]),
            },
        );
    }

    function toggleSelectAll(checked: boolean) {
        setSelectedIds(checked ? posts.data.map((row) => row.id) : []);
    }

    function toggleRow(id: number, checked: boolean) {
        setSelectedIds((prev) =>
            checked
                ? Array.from(new Set([...prev, id]))
                : prev.filter((item) => item !== id),
        );
    }

    const allSelected =
        posts.data.length > 0 &&
        posts.data.every((row) => selectedIds.includes(row.id));

    const columns: DataTableColumn<PostSummary>[] = [
        {
            key: 'select',
            header: (
                <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) =>
                        toggleSelectAll(checked === true)
                    }
                    aria-label="Pilih semua konten di halaman ini"
                />
            ),
            className: 'w-10',
            render: (row) => (
                <Checkbox
                    checked={selectedIds.includes(row.id)}
                    onCheckedChange={(checked) =>
                        toggleRow(row.id, checked === true)
                    }
                    aria-label={`Pilih ${row.title}`}
                />
            ),
        },
        {
            key: 'title',
            header: 'Judul',
            render: (row) => (
                <div className="space-y-0.5">
                    <Link
                        href={postsRoutes.edit.url(row.id)}
                        className="font-medium hover:underline"
                    >
                        {row.title}
                    </Link>
                </div>
            ),
        },
        {
            key: 'type',
            header: 'Jenis',
            render: (row) => row.typeName,
        },
        {
            key: 'status',
            header: 'Status terjemahan',
            render: (row) => (
                <div className="flex min-w-44 flex-wrap gap-1.5">
                    {row.statuses.map((status) => {
                        const scheduledHint =
                            status.isScheduled && status.published_at
                                ? ` — Tayang otomatis ${new Date(status.published_at).toLocaleString('id-ID')}`
                                : '';

                        return (
                            <Badge
                                key={status.code}
                                variant={
                                    status.status === 'Published' &&
                                    !status.isScheduled
                                        ? 'default'
                                        : 'secondary'
                                }
                                title={`${status.name}: ${formatStatusLabel(status)}${scheduledHint}`}
                            >
                                {status.code.toUpperCase()}:{' '}
                                {formatStatusLabel(status)}
                            </Badge>
                        );
                    })}
                </div>
            ),
        },
        {
            key: 'author',
            header: 'Penulis',
            render: (row) => row.author,
        },
        {
            key: 'updated_at',
            header: 'Diperbarui',
            render: (row) =>
                row.updated_at
                    ? new Date(row.updated_at).toLocaleString('id-ID')
                    : '-',
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (row) => (
                <div className="flex flex-wrap justify-end gap-1.5">
                    {row.publicUrl && (
                        <Button size="sm" variant="ghost" asChild>
                            <a
                                href={row.publicUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Lihat di website publik"
                            >
                                <ExternalLink
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Lihat
                            </a>
                        </Button>
                    )}
                    <Button size="sm" variant="outline" asChild>
                        <Link href={postsRoutes.edit.url(row.id)}>Ubah</Link>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => duplicateAsDraft(row)}
                        title="Duplikat sebagai draf baru"
                    >
                        <Copy className="size-3.5" aria-hidden="true" />
                        Duplikat
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => moveToTrash(row)}
                    >
                        Sampah
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title={screenTitle} />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {screenTitle}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola publikasi berita, pengumuman, agenda, dan
                            artikel dalam seluruh bahasa aktif.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" asChild>
                            <Link href={postsRoutes.trash.url()}>
                                <Trash2 className="size-4" aria-hidden="true" />
                                Sampah
                            </Link>
                        </Button>
                        <Button asChild data-testid="create-post-button">
                            <Link href={createHref}>
                                <Plus className="size-4" aria-hidden="true" />
                                {createButtonLabel}
                            </Link>
                        </Button>
                    </div>
                </div>

                <div
                    role="tablist"
                    aria-label="Tab jenis konten"
                    className="flex flex-wrap gap-1.5 border-b pb-3"
                >
                    <Button
                        type="button"
                        size="sm"
                        variant={filters.type === null ? 'default' : 'outline'}
                        onClick={() => applyFilters({ type: null })}
                    >
                        Semua Konten
                    </Button>
                    {contentTypes.map((ct) => (
                        <Button
                            key={ct.slug}
                            type="button"
                            size="sm"
                            variant={
                                filters.type === ct.slug ? 'default' : 'outline'
                            }
                            onClick={() => applyFilters({ type: ct.slug })}
                        >
                            {ct.name}
                        </Button>
                    ))}
                </div>

                <div className="flex flex-wrap items-end gap-3">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters({
                                search: searchInput.trim() || null,
                            });
                        }}
                        className="flex items-center gap-2"
                    >
                        <Input
                            type="search"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari judul konten…"
                            aria-label="Cari judul konten"
                            className="w-60"
                        />
                        <Button type="submit" variant="outline" size="sm">
                            <Search className="size-4" aria-hidden="true" />
                            Cari
                        </Button>
                    </form>

                    <Select
                        value={filters.status ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                status: value === 'all' ? null : value,
                            })
                        }
                    >
                        <SelectTrigger
                            className="w-40"
                            aria-label="Filter status"
                        >
                            <SelectValue placeholder="Semua status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua status</SelectItem>
                            <SelectItem value="Draft">Draf</SelectItem>
                            <SelectItem value="Published">Terbit</SelectItem>
                        </SelectContent>
                    </Select>

                    {categories.length > 0 && (
                        <Select
                            value={
                                filters.category_id
                                    ? String(filters.category_id)
                                    : 'all'
                            }
                            onValueChange={(value) =>
                                applyFilters({
                                    category_id:
                                        value === 'all' ? null : Number(value),
                                })
                            }
                        >
                            <SelectTrigger
                                className="w-48"
                                aria-label="Filter kategori"
                            >
                                <SelectValue placeholder="Semua kategori" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    Semua kategori
                                </SelectItem>
                                {categories.map((cat) => (
                                    <SelectItem
                                        key={cat.id}
                                        value={String(cat.id)}
                                    >
                                        {cat.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}

                    <Select
                        value={filters.translation ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                translation: value === 'all' ? null : value,
                            })
                        }
                    >
                        <SelectTrigger
                            className="w-52"
                            aria-label="Filter terjemahan"
                        >
                            <SelectValue placeholder="Semua terjemahan" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                Semua terjemahan
                            </SelectItem>
                            <SelectItem value="incomplete">
                                Terjemahan belum lengkap
                            </SelectItem>
                        </SelectContent>
                    </Select>

                    <div className="flex items-center gap-1.5">
                        <Input
                            type="date"
                            value={filters.date_from ?? ''}
                            aria-label="Dari tanggal"
                            className="w-38"
                            onChange={(e) =>
                                applyFilters({
                                    date_from: e.target.value || null,
                                })
                            }
                        />
                        <span className="text-xs text-muted-foreground">–</span>
                        <Input
                            type="date"
                            value={filters.date_to ?? ''}
                            aria-label="Sampai tanggal"
                            className="w-38"
                            onChange={(e) =>
                                applyFilters({
                                    date_to: e.target.value || null,
                                })
                            }
                        />
                    </div>
                </div>

                {selectedIds.length > 0 && (
                    <div
                        data-testid="posts-bulk-toolbar"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-2.5 text-sm"
                    >
                        <span>{selectedIds.length} konten dipilih</span>
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedIds([])}
                            >
                                Batalkan pilihan
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={bulkMoveToTrash}
                            >
                                <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Pindahkan ke sampah
                            </Button>
                        </div>
                    </div>
                )}

                <div
                    aria-busy={loading}
                    className={loading ? 'opacity-60' : undefined}
                >
                    {loading && (
                        <p className="mb-3 text-sm text-muted-foreground">
                            Memuat posts…
                        </p>
                    )}
                    <DataTable
                        columns={columns}
                        data={posts.data}
                        rowKey={(row) => row.id}
                        emptyMessage="Belum ada konten yang sesuai. Tambahkan konten pertama melalui tombol di kanan atas."
                    />
                </div>

                {posts.last_page > 1 && (
                    <nav
                        aria-label="Halaman daftar konten"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {posts.links.map((link, index) =>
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
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : (
                                <span
                                    key={`${link.label}-${index}`}
                                    aria-disabled="true"
                                    className="rounded-md border px-3 py-2 text-sm text-muted-foreground opacity-50"
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ),
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}

PostsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Konten',
            href: postsIndex(),
        },
    ],
};
