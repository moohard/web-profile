import { Head, router } from '@inertiajs/react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboard } from '@/routes/admin';
import homepageLinks, {
    index as homepageLinksIndex,
} from '@/routes/admin/homepage-links';

export type HomepageLink = {
    id: number;
    group: string;
    title: string;
    description: string | null;
    url: string | null;
    icon: string | null;
    cta_label: string | null;
    badge: string | null;
    accent: string | null;
    tier: string | null;
    is_external: boolean;
    is_active: boolean;
    sort_order: number;
};

export const GROUP_LABELS: Record<string, string> = {
    quick_access: 'Akses cepat',
    document: 'Dokumen & formulir',
    live_info: 'Kartu transparansi (info live)',
    related_link: 'Tautan terkait (footer)',
};

const GROUP_HINTS: Record<string, string> = {
    quick_access:
        'Kartu layanan di bawah hero. Tier "primary" tampil sebagai kartu besar (maks 4), "secondary" jadi pil tautan.',
    document: 'Daftar unduhan format berkas permohonan.',
    live_info: 'Kartu SIPP / jadwal sidang pada section transparansi.',
    related_link: 'Tautan instansi terkait yang tampil di footer.',
};

export default function HomepageLinksIndex({
    links,
}: {
    links: HomepageLink[];
}) {
    const columns: DataTableColumn<HomepageLink>[] = [
        {
            key: 'title',
            header: 'Judul',
            render: (link) => (
                <span className="font-medium">
                    {link.title}
                    {!link.is_active && (
                        <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                            nonaktif
                        </span>
                    )}
                </span>
            ),
        },
        {
            key: 'url',
            header: 'Tautan',
            render: (link) => (
                <span className="text-xs text-muted-foreground">
                    {link.url ?? '—'}
                </span>
            ),
        },
        {
            key: 'tier',
            header: 'Tier / Aksen',
            render: (link) =>
                [link.tier, link.accent].filter(Boolean).join(' · ') || '—',
        },
        {
            key: 'sort_order',
            header: 'Urutan',
            render: (link) => link.sort_order,
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (link) => (
                <div className="flex justify-end gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        asChild
                        data-testid={`homepage-link-edit-${link.id}`}
                    >
                        <a href={homepageLinks.edit.url(link.id)}>Ubah</a>
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        data-testid={`homepage-link-delete-${link.id}`}
                        onClick={() => {
                            if (confirm(`Hapus "${link.title}"?`)) {
                                router.delete(
                                    homepageLinks.destroy.url(link.id),
                                );
                            }
                        }}
                    >
                        Hapus
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title="Konten Beranda" />
            <div className="space-y-6 p-6" data-testid="homepage-links-page">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            Konten Beranda
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola akses cepat, dokumen, kartu transparansi, dan
                            tautan terkait tanpa mengubah kode.
                        </p>
                    </div>
                    <Button asChild data-testid="homepage-link-create">
                        <a href={homepageLinks.create.url()}>Tambah item</a>
                    </Button>
                </div>

                {Object.keys(GROUP_LABELS).map((group) => (
                    <Card key={group} data-testid={`homepage-group-${group}`}>
                        <CardHeader>
                            <CardTitle>{GROUP_LABELS[group]}</CardTitle>
                            <p className="text-xs text-muted-foreground">
                                {GROUP_HINTS[group]}
                            </p>
                        </CardHeader>
                        <CardContent>
                            <DataTable
                                columns={columns}
                                data={links.filter(
                                    (link) => link.group === group,
                                )}
                                rowKey={(link) => link.id}
                                emptyMessage="Belum ada item."
                            />
                        </CardContent>
                    </Card>
                ))}
            </div>
        </>
    );
}

HomepageLinksIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Konten Beranda', href: homepageLinksIndex() },
    ],
};
