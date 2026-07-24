import { Head, router } from '@inertiajs/react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import innovationsRoutes, {
    index as innovationsIndex,
} from '@/routes/admin/innovations';

type Innovation = {
    id: number;
    title: string;
    icon: string;
    link: string | null;
    sort_order: number;
};

export default function InnovationsIndex({
    innovations,
}: {
    innovations: Innovation[];
}) {
    const columns: DataTableColumn<Innovation>[] = [
        {
            key: 'title',
            header: 'Judul',
            render: (innovation) => innovation.title,
        },
        {
            key: 'icon',
            header: 'Ikon',
            render: (innovation) => innovation.icon,
        },
        {
            key: 'sort_order',
            header: 'Urutan',
            render: (innovation) => innovation.sort_order,
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (innovation) => (
                <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <a href={innovationsRoutes.edit.url(innovation.id)}>
                            Ubah
                        </a>
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                            if (
                                confirm(`Hapus inovasi "${innovation.title}"?`)
                            ) {
                                router.delete(
                                    innovationsRoutes.destroy.url(
                                        innovation.id,
                                    ),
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
            <Head title="Inovasi" />
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-semibold">Inovasi</h1>
                    <Button asChild>
                        <a href={innovationsRoutes.create.url()}>
                            Tambah inovasi
                        </a>
                    </Button>
                </div>
                <DataTable
                    columns={columns}
                    data={innovations}
                    rowKey={(innovation) => innovation.id}
                    emptyMessage="Belum ada inovasi."
                />
            </div>
        </>
    );
}

InnovationsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Inovasi', href: innovationsIndex() },
    ],
};
