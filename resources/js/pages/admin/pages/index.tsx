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
import pagesRoutes, { index as pagesIndex } from '@/routes/admin/pages';

type PageLanguageStatus = {
    code: string;
    name: string;
    status: string | null;
};

type PageSummary = {
    id: number;
    title: string;
    mode: string;
    template_key?: string;
    status: string | null;
    statuses?: PageLanguageStatus[];
    updated_at: string;
    editUrl: string;
    publicUrl?: string | null;
    canEdit?: boolean;
    canDuplicate?: boolean;
};

type Paginated<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page?: number;
    last_page?: number;
    meta?: { current_page: number; last_page: number };
};

type Filters = {
    status: string | null;
    search?: string | null;
    translation?: string | null;
};

function formatPageStatus(status: string | null): string {
    if (status === 'Published') {
        return 'Terbit';
    }

    if (status === 'Draft') {
        return 'Draf';
    }

    return 'Belum ada';
}

export default function PagesIndex({
    pages,
    filters,
}: {
    pages: Paginated<PageSummary>;
    filters: Filters;
}) {
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    function applyFilters(next: Partial<Filters>) {
        const status = next.status !== undefined ? next.status : filters.status;
        const search =
            next.search !== undefined ? next.search : (filters.search ?? null);
        const translation =
            next.translation !== undefined
                ? next.translation
                : (filters.translation ?? null);

        const query: Record<string, string> = {};

        if (status) {
            query.status = status;
        }

        if (search) {
            query.search = search;
        }

        if (translation) {
            query.translation = translation;
        }

        setSelectedIds([]);
        router.get(pagesIndex.url({ query }), undefined, {
            preserveState: true,
            preserveScroll: true,
        });
    }

    function moveToTrash(page: PageSummary) {
        if (!confirm(`Pindahkan halaman "${page.title}" ke sampah?`)) {
            return;
        }

        router.delete(pagesRoutes.destroy.url(page.id), {
            preserveScroll: true,
        });
    }

    function duplicateAsDraft(page: PageSummary) {
        router.post(
            pagesRoutes.duplicate.url(page.id),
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
                `Pindahkan ${selectedIds.length} halaman terpilih ke sampah?`,
            )
        ) {
            return;
        }

        router.post(
            pagesRoutes.bulk.url(),
            { action: 'trash', ids: selectedIds },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedIds([]),
            },
        );
    }

    const allSelected =
        pages.data.length > 0 &&
        pages.data.every((row) => selectedIds.includes(row.id));

    const lastPage = pages.last_page ?? pages.meta?.last_page ?? 1;

    const columns: DataTableColumn<PageSummary>[] = [
        {
            key: 'select',
            header: (
                <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) =>
                        setSelectedIds(
                            checked === true
                                ? pages.data.map((row) => row.id)
                                : [],
                        )
                    }
                    aria-label="Pilih semua halaman"
                />
            ),
            className: 'w-10',
            render: (row) => (
                <Checkbox
                    checked={selectedIds.includes(row.id)}
                    onCheckedChange={(checked) =>
                        setSelectedIds((prev) =>
                            checked === true
                                ? Array.from(new Set([...prev, row.id]))
                                : prev.filter((item) => item !== row.id),
                        )
                    }
                    aria-label={`Pilih ${row.title}`}
                />
            ),
        },
        {
            key: 'title',
            header: 'Judul Halaman',
            render: (row) =>
                row.canEdit !== false ? (
                    <Link
                        href={pagesRoutes.edit.url(row.id)}
                        className="font-medium hover:underline"
                    >
                        {row.title}
                    </Link>
                ) : (
                    <span className="font-medium">{row.title}</span>
                ),
        },
        {
            key: 'mode',
            header: 'Tata Letak',
            render: (row) => (
                <Badge variant={row.mode === 'Code' ? 'default' : 'secondary'}>
                    {row.mode === 'Code'
                        ? 'HTML Lanjutan'
                        : `Visual (${row.template_key ?? 'default'})`}
                </Badge>
            ),
        },
        {
            key: 'status',
            header: 'Status terjemahan',
            render: (row) =>
                row.statuses && row.statuses.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                        {row.statuses.map((st) => (
                            <Badge
                                key={st.code}
                                variant={
                                    st.status === 'Published'
                                        ? 'default'
                                        : 'secondary'
                                }
                                title={`${st.name}: ${formatPageStatus(st.status)}`}
                            >
                                {st.code.toUpperCase()}:{' '}
                                {formatPageStatus(st.status)}
                            </Badge>
                        ))}
                    </div>
                ) : (
                    <Badge
                        variant={
                            row.status === 'Published' ? 'default' : 'secondary'
                        }
                    >
                        {formatPageStatus(row.status)}
                    </Badge>
                ),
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
                    {row.canEdit !== false && (
                        <Button size="sm" variant="outline" asChild>
                            <Link href={pagesRoutes.edit.url(row.id)}>
                                Ubah
                            </Link>
                        </Button>
                    )}
                    {row.canDuplicate !== false && (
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
                    )}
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
            <Head title="Halaman" />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">Halaman</h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola halaman profil instansi seperti Visi-Misi,
                            Struktur Organisasi, dan Layanan.
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <Link href={pagesRoutes.trash.url()}>
                                <Trash2 className="size-4" aria-hidden="true" />
                                Sampah
                            </Link>
                        </Button>
                        <Button asChild>
                            <Link href={pagesRoutes.create.url()}>
                                <Plus className="size-4" aria-hidden="true" />
                                Tambah halaman
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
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
                            placeholder="Cari judul halaman…"
                            aria-label="Cari judul halaman"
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
                        <SelectTrigger className="w-44">
                            <SelectValue placeholder="Semua status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua status</SelectItem>
                            <SelectItem value="Draft">Draf</SelectItem>
                            <SelectItem value="Published">Terbit</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select
                        value={filters.translation ?? 'all'}
                        onValueChange={(value) =>
                            applyFilters({
                                translation: value === 'all' ? null : value,
                            })
                        }
                    >
                        <SelectTrigger className="w-52">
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
                </div>

                {selectedIds.length > 0 && (
                    <div
                        data-testid="pages-bulk-toolbar"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-2.5 text-sm"
                    >
                        <span>{selectedIds.length} halaman dipilih</span>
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

                <DataTable
                    columns={columns}
                    data={pages.data}
                    rowKey={(row) => row.id}
                    emptyMessage="Belum ada halaman. Tambahkan halaman pertama melalui tombol di kanan atas."
                />

                {lastPage > 1 && (
                    <nav
                        aria-label="Halaman daftar halaman"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {pages.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    preserveState
                                    preserveScroll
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

PagesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Halaman',
            href: pagesIndex(),
        },
    ],
};
