import { Button } from '@/components/ui/button';

function formatSavedAt(epochMs: number): string {
    const date = new Date(epochMs);

    if (Number.isNaN(date.getTime())) {
        return String(epochMs);
    }

    return date.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Tawaran pulihkan draft otomatis: non-destruktif, pengguna memilih
 * Pulihkan atau Buang. Tidak mengubah apa pun sebelum dipilih.
 */
export function AutosaveBanner({
    savedAt,
    conflict = false,
    unknownBase = false,
    onRestore,
    onDiscard,
}: {
    /** Waktu simpan sebagai epoch milidetik (UTC). */
    savedAt: number;
    /** True bila server berubah setelah versi dasar draft — tampilkan peringatan. */
    conflict?: boolean;
    /** True bila dasar versi tak dikenal (snapshot lama) — minta banding manual. */
    unknownBase?: boolean;
    onRestore: () => void;
    onDiscard: () => void;
}) {
    return (
        <div
            data-testid="autosave-banner"
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-800 dark:bg-amber-950"
        >
            <p>
                Ditemukan draft otomatis ({formatSavedAt(savedAt)}). Pulihkan
                untuk melanjutkan tulisan yang belum tersimpan.
                {conflict && (
                    <>
                        {' '}
                        <strong>
                            Perhatian: data di server berubah setelah draft ini
                            dibuat — memulihkan dapat menimpa perubahan orang
                            lain.
                        </strong>
                    </>
                )}
                {!conflict && unknownBase && (
                    <>
                        {' '}
                        <span>
                            Catatan: versi dasar draft ini tidak diketahui
                            (dibuat sebelum pelacakan versi) — bandingkan dengan
                            data server sebelum memulihkan.
                        </span>
                    </>
                )}
            </p>
            <div className="flex gap-2">
                <Button type="button" size="sm" onClick={onRestore}>
                    Pulihkan
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onDiscard}
                >
                    Buang
                </Button>
            </div>
        </div>
    );
}
