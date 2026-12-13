import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    HardDrive,
    Loader2,
} from 'lucide-react';

type EditorSaveStatusProps = {
    isDirty: boolean;
    isProcessing: boolean;
    lastSavedAt: number | null;
    hasConflict: boolean;
};

/**
 * Indikator status penyimpanan editor yang mudah dipahami admin non-developer.
 */
export function EditorSaveStatus({
    isDirty,
    isProcessing,
    lastSavedAt,
    hasConflict,
}: EditorSaveStatusProps) {
    if (hasConflict) {
        return (
            <div
                data-testid="editor-save-status"
                data-status="conflict"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
            >
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                <span>Konflik versi — pilih tindakan penyelesaian</span>
            </div>
        );
    }

    if (isProcessing) {
        return (
            <div
                data-testid="editor-save-status"
                data-status="saving"
                className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
            >
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                <span>Menyimpan ke server…</span>
            </div>
        );
    }

    if (isDirty && lastSavedAt !== null) {
        const formattedTime = new Date(lastSavedAt).toLocaleTimeString(
            'id-ID',
            {
                hour: '2-digit',
                minute: '2-digit',
            },
        );

        return (
            <div
                data-testid="editor-save-status"
                data-status="local-draft"
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200"
            >
                <HardDrive className="size-3.5" aria-hidden="true" />
                <span>
                    Draf lokal tersimpan ({formattedTime}) — belum disimpan ke
                    server
                </span>
            </div>
        );
    }

    if (isDirty) {
        return (
            <div
                data-testid="editor-save-status"
                data-status="unsaved"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/70 px-3 py-1 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
            >
                <Clock className="size-3.5" aria-hidden="true" />
                <span>Perubahan belum disimpan</span>
            </div>
        );
    }

    return (
        <div
            data-testid="editor-save-status"
            data-status="saved"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
        >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>Tersimpan di server</span>
        </div>
    );
}
