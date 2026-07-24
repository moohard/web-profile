import { Head, router } from '@inertiajs/react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import awardsRoutes, { index as awardsIndex } from '@/routes/admin/awards';

type Award = {
    id: number;
    title: string;
    description: string | null;
    image_path: string | null;
    year: number | null;
    link: string | null;
    sort_order: number;
};

export default function AwardsIndex({ awards }: { awards: Award[] }) {
    const columns: DataTableColumn<Award>[] = [
        { key: 'title', header: 'Judul', render: (award) => award.title },
        { key: 'year', header: 'Tahun', render: (award) => award.year ?? '—' },
        {
            key: 'sort_order',
            header: 'Urutan',
            render: (award) => award.sort_order,
        },
        {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (award) => (
                <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <a href={awardsRoutes.edit.url(award.id)}>Ubah</a>
                    </Button>
                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                            if (
                                confirm(`Hapus penghargaan "${award.title}"?`)
                            ) {
                                router.delete(
                                    awardsRoutes.destroy.url(award.id),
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
            <Head title="Penghargaan" />
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-semibold">Penghargaan</h1>
                    <Button asChild>
                        <a href={awardsRoutes.create.url()}>
                            Tambah penghargaan
                        </a>
                    </Button>
                </div>
                <DataTable
                    columns={columns}
                    data={awards}
                    rowKey={(award) => award.id}
                    emptyMessage="Belum ada penghargaan."
                />
            </div>
        </>
    );
}

AwardsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Penghargaan', href: awardsIndex() },
    ],
};
