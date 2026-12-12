import { useState } from 'react';
import { readXsrfToken } from '@/components/admin/ai-suggest-button';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { parseJsonBody } from '@/lib/http-json';
import { cn } from '@/lib/utils';

export type RevisionSummary = {
    id: number;
    title: string | null;
    body: string | null;
    author_name: string;
    created_at: string | null;
};

function formatCreatedAt(iso: string | null): string {
    if (!iso) {
        return '-';
    }

    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) {
        return iso;
    }

    return date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Dialog riwayat revisi ala wp-admin: daftar snapshot judul + isi, pratinjau
 * per revisi, dan pulihkan ke form (client-side; pengguna tetap menekan
 * Terbitkan/Simpan). Isi revisi sudah tersanitasi saat disimpan server.
 */
export function RevisionHistoryDialog({
    endpoint,
    languageName,
    onRestore,
}: {
    endpoint: string;
    languageName: string;
    onRestore: (revision: { title: string; body: string }) => void;
}) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [revisions, setRevisions] = useState<RevisionSummary[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const selected = revisions.find((revision) => revision.id === selectedId);

    async function openDialog() {
        setOpen(true);
        setLoading(true);
        setError(null);
        setRevisions([]);
        setSelectedId(null);

        try {
            const response = await fetch(endpoint, {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': readXsrfToken(),
                },
                credentials: 'same-origin',
            });
            const result = await parseJsonBody<{
                revisions?: RevisionSummary[];
                message?: string;
            }>(response);

            if (
                result.error !== undefined ||
                !Array.isArray(result.data.revisions)
            ) {
                setError(result.error ?? 'Riwayat tidak dapat dimuat.');

                return;
            }

            setRevisions(result.data.revisions);
            setSelectedId(result.data.revisions[0]?.id ?? null);
        } catch {
            setError('Gagal menghubungi server.');
        } finally {
            setLoading(false);
        }
    }

    function restoreSelected() {
        if (!selected) {
            return;
        }

        // Batasan cakupan: hanya judul + HTML yang dipulihkan ke form.
        // Payload JSON utuh tetap tersimpan di server untuk arsip dan
        // tidak dirender mentah ke halaman.
        onRestore({
            title: selected.title ?? '',
            body: selected.body ?? '',
        });
        setOpen(false);
    }

    return (
        <>
            <Button type="button" variant="outline" onClick={openDialog}>
                Riwayat
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    className="max-h-[90vh] overflow-y-auto sm:max-w-4xl"
                    data-testid="revision-history"
                >
                    <DialogHeader>
                        <DialogTitle>
                            Riwayat revisi ({languageName})
                        </DialogTitle>
                        <DialogDescription>
                            Snapshot tersimpan otomatis setiap judul atau isi
                            berubah. Pemulihan hanya mengisi judul dan isi HTML
                            ke form — tekan Terbitkan atau Simpan untuk
                            menyimpan.
                        </DialogDescription>
                    </DialogHeader>

                    {loading && (
                        <div className="min-h-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
                    )}
                    {error && (
                        <p className="text-sm text-destructive">{error}</p>
                    )}
                    {!loading && !error && revisions.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            Belum ada revisi.
                        </p>
                    )}
                    {!loading && !error && revisions.length > 0 && (
                        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
                            <ul className="max-h-96 space-y-1 overflow-y-auto">
                                {revisions.map((revision) => (
                                    <li key={revision.id}>
                                        <button
                                            type="button"
                                            data-testid={`revision-history-item-${revision.id}`}
                                            onClick={() =>
                                                setSelectedId(revision.id)
                                            }
                                            aria-pressed={
                                                selectedId === revision.id
                                            }
                                            className={cn(
                                                'w-full rounded-md border px-3 py-2 text-left text-sm transition-colors',
                                                selectedId === revision.id
                                                    ? 'border-primary bg-primary/5'
                                                    : 'hover:bg-muted/60',
                                            )}
                                        >
                                            <span className="block truncate font-medium">
                                                {revision.title ||
                                                    '(tanpa judul)'}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                Diganti oleh{' '}
                                                {revision.author_name} ·{' '}
                                                {formatCreatedAt(
                                                    revision.created_at,
                                                )}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <div className="space-y-3">
                                {selected && (
                                    <>
                                        <h3 className="text-lg font-semibold">
                                            {selected.title || '(tanpa judul)'}
                                        </h3>
                                        {selected.body === null ||
                                        selected.body === '' ? (
                                            <p className="text-sm text-muted-foreground">
                                                (Isi kosong pada revisi ini.)
                                            </p>
                                        ) : (
                                            // Body sudah disanitasi endpoint
                                            // revisi sesuai tipe konten (mode
                                            // Code: profil cms_page tanpa
                                            // script/handler).
                                            <div
                                                className="prose max-w-none rounded-lg border bg-background p-4"
                                                dangerouslySetInnerHTML={{
                                                    __html: selected.body,
                                                }}
                                            />
                                        )}
                                        <Button
                                            type="button"
                                            onClick={restoreSelected}
                                        >
                                            Pulihkan ke form
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
