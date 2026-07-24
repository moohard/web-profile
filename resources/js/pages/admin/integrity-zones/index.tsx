import { Head, router } from '@inertiajs/react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import integrityZonesRoutes, {
    index as integrityZonesIndex,
} from '@/routes/admin/integrity-zones';

type IntegrityZone = {
    id: number;
    title: string;
    image_path: string | null;
    link: string | null;
    sort_order: number;
};

export default function IntegrityZonesIndex({
    integrityZones,
}: {
    integrityZones: IntegrityZone[];
}) {
    const columns: DataTableColumn<IntegrityZone>[] = [
        {
            key: 'title',
            header: 'Judul',
            render: (integrityZone) => integrityZone.title,
        },
        {
            key: 'sort_order',
            header: 'Urutan',
            render: (integrityZone) => integrityZone.sort_order,
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (integrityZone) => (
                <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <a
                            href={integrityZonesRoutes.edit.url(
                                integrityZone.id,
                            )}
                        >
                            Ubah
                        </a>
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                            if (
                                confirm(
                                    `Hapus zona integritas "${integrityZone.title}"?`,
                                )
                            ) {
                                router.delete(
                                    integrityZonesRoutes.destroy.url(
                                        integrityZone.id,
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
            <Head title="Zona Integritas" />
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-semibold">Zona Integritas</h1>
                    <Button asChild>
                        <a href={integrityZonesRoutes.create.url()}>
                            Tambah zona integritas
                        </a>
                    </Button>
                </div>
                <DataTable
                    columns={columns}
                    data={integrityZones}
                    rowKey={(integrityZone) => integrityZone.id}
                    emptyMessage="Belum ada zona integritas."
                />
            </div>
        </>
    );
}

IntegrityZonesIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Zona Integritas', href: integrityZonesIndex() },
    ],
};
