import { Head, router } from '@inertiajs/react';
import { ExternalLink, Image as ImageIcon, Plus } from 'lucide-react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import bannersRoutes, { index as bannersIndex } from '@/routes/admin/banners';

type Banner = {
    id: number;
    title: string;
    subtitle: string | null;
    eyebrow: string | null;
    image_path: string | null;
    video_path: string | null;
    media_type: 'image' | 'video';
    cta_text: string | null;
    cta_link: string | null;
    secondary_cta_text: string | null;
    secondary_cta_link: string | null;
    is_active: boolean;
    sort_order: number;
};

export default function BannersIndex({ banners }: { banners: Banner[] }) {
    const columns: DataTableColumn<Banner>[] = [
        {
            key: 'preview',
            header: 'Visual Poster',
            className: 'w-32',
            render: (banner) => (
                <div className="relative flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-muted/30 shadow-xs">
                    {banner.image_path ? (
                        <img
                            src={banner.image_path}
                            alt={banner.title}
                            className="h-full w-full object-cover object-center"
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-1 text-muted-foreground/60">
                            <ImageIcon className="size-5" />
                            <span className="text-xs">Tanpa Gambar</span>
                        </div>
                    )}
                </div>
            ),
        },
        {
            key: 'title',
            header: 'Informasi Banner',
            render: (banner) => (
                <div className="space-y-1">
                    {banner.eyebrow && (
                        <span className="inline-flex items-center rounded-sm bg-primary/10 px-2 py-0.5 text-xs font-bold tracking-wider text-primary uppercase">
                            {banner.eyebrow}
                        </span>
                    )}
                    <p className="font-semibold text-foreground">
                        {banner.title}
                    </p>
                    {banner.subtitle && (
                        <p className="line-clamp-1 max-w-md text-xs text-muted-foreground">
                            {banner.subtitle}
                        </p>
                    )}
                </div>
            ),
        },
        {
            key: 'cta',
            header: 'Aksi & Tautan',
            render: (banner) => (
                <div className="space-y-1 text-xs">
                    {banner.cta_link ? (
                        <a
                            href={banner.cta_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                            <span>
                                {banner.cta_text || 'Lihat Lebih Lanjut'}
                            </span>
                            <ExternalLink className="size-3" />
                        </a>
                    ) : (
                        <span className="text-muted-foreground/60">-</span>
                    )}
                </div>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            className: 'w-24 text-center',
            render: (banner) => (
                <Badge variant={banner.is_active ? 'default' : 'secondary'}>
                    {banner.is_active ? 'Aktif' : 'Nonaktif'}
                </Badge>
            ),
        },
        {
            key: 'sort_order',
            header: 'Urutan',
            className: 'w-20 text-center',
            render: (banner) => (
                <span className="font-mono text-sm font-semibold text-muted-foreground">
                    #{banner.sort_order}
                </span>
            ),
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right w-36',
            render: (banner) => (
                <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <a href={bannersRoutes.edit.url(banner.id)}>Ubah</a>
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                            if (confirm(`Hapus banner "${banner.title}"?`)) {
                                router.delete(
                                    bannersRoutes.destroy.url(banner.id),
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
            <Head title="Banner Hero" />
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                            Banner Hero (Slider)
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Kelola slide poster grafis maklumat, layanan
                            prioritas, dan pengumuman di beranda utama.
                        </p>
                    </div>
                    <Button asChild>
                        <a
                            href={bannersRoutes.create.url()}
                            className="inline-flex items-center gap-1.5"
                        >
                            <Plus className="size-4" />
                            Tambah Banner
                        </a>
                    </Button>
                </div>
                <DataTable
                    columns={columns}
                    data={banners}
                    rowKey={(banner) => banner.id}
                    emptyMessage="Belum ada banner hero yang dibuat."
                />
            </div>
        </>
    );
}

BannersIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Tampilan', href: '#' },
        { title: 'Banner Hero', href: bannersIndex() },
    ],
};
