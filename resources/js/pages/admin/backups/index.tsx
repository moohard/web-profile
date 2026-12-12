import { Head, router } from '@inertiajs/react';
import { DatabaseBackup, Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import backups from '@/routes/admin/backups';

type BackupRow = {
    file: string;
    size: number;
    date: string;
};

function formatBytes(bytes: number): string {
    if (bytes <= 0) {
        return '0 B';
    }

    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1,
    );

    return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatTime(iso: string): string {
    return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function BackupsIndex({
    backups: rows,
    usedStorage,
    schedule,
}: {
    backups: BackupRow[];
    usedStorage: number;
    schedule: string;
}) {
    const [creating, setCreating] = useState(false);

    function createBackup() {
        router.post(backups.store.url(), undefined, {
            preserveScroll: true,
            onStart: () => setCreating(true),
            onFinish: () => setCreating(false),
        });
    }

    function deleteBackup(row: BackupRow) {
        if (!confirm(`Hapus berkas cadangan "${row.file}"?`)) {
            return;
        }

        router.delete(backups.destroy.url(row.file), {
            preserveScroll: true,
        });
    }

    const columns: DataTableColumn<BackupRow>[] = [
        {
            key: 'file',
            header: 'Berkas',
            render: (row) => (
                <span className="font-mono text-sm">{row.file}</span>
            ),
        },
        {
            key: 'date',
            header: 'Dibuat',
            render: (row) => (
                <span className="text-sm whitespace-nowrap">
                    {formatTime(row.date)}
                </span>
            ),
        },
        {
            key: 'size',
            header: 'Ukuran',
            render: (row) => formatBytes(row.size),
        },
        {
            key: 'actions',
            header: '',
            render: (row) => (
                <div className="flex justify-end gap-2">
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        data-testid={`backup-download-${row.file}`}
                    >
                        <a href={backups.download.url(row.file)}>
                            <Download className="size-4" />
                            Unduh
                        </a>
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteBackup(row)}
                        data-testid={`backup-delete-${row.file}`}
                    >
                        <Trash2 className="size-4 text-destructive" />
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title="Cadangan" />
            <div className="space-y-6 p-6" data-testid="backups-page">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Cadangan</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Cadangan otomatis database dan media. Jadwal:{' '}
                            {schedule}. Total penyimpanan terpakai:{' '}
                            {formatBytes(usedStorage)}.
                        </p>
                    </div>
                    <Button
                        onClick={createBackup}
                        disabled={creating}
                        data-testid="backup-create-button"
                    >
                        <DatabaseBackup className="size-4" />
                        {creating ? 'Membuat cadangan…' : 'Backup sekarang'}
                    </Button>
                </div>

                <DataTable
                    columns={columns}
                    data={rows}
                    rowKey={(row) => row.file}
                    emptyMessage="Belum ada cadangan. Klik 'Backup sekarang' atau tunggu jadwal harian."
                />
            </div>
        </>
    );
}

BackupsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Cadangan',
            href: backups.index(),
        },
    ],
};
