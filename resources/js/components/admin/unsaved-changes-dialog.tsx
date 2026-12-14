import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { AutosaveSnapshotState } from '@/hooks/use-local-autosave';

type UnsavedChangesDialogProps = {
    open: boolean;
    /**
     * Keadaan cadangan lokal untuk isi form saat ini. Hanya
     * `verified-current` yang boleh diklaim tercadangkan; status lain
     * (termasuk tidak diisi, mis. halaman tanpa autosave) diperlakukan
     * sebagai tidak aman.
     */
    autosaveState?: AutosaveSnapshotState | null;
    /** True bila penyimpanan ke server sedang berjalan, hasil belum diketahui. */
    isProcessing?: boolean;
    onStay: () => void;
    onLeave: () => void;
};

/** Penjelasan kenapa ketikan terkini tidak terbukti tercadangkan. */
function unsafeReason(state: AutosaveSnapshotState | null): string {
    if (state?.status === 'failed') {
        return 'Cadangan lokal gagal disimpan (penyimpanan perangkat penuh atau diblokir), jadi ketikan terakhir Anda tidak tercadangkan.';
    }

    if (state?.status === 'stale') {
        return 'Draf lokal yang ada berasal dari ketikan sebelumnya dan belum mencakup perubahan terbaru Anda.';
    }

    if (state?.status === 'skipped' && state.reason === 'backup-pending') {
        return 'Ada draf lokal lama yang belum Anda putuskan (Pulihkan/Buang), sehingga ketikan saat ini belum dicadangkan dan draf lama itu tidak ditimpa.';
    }

    if (state?.status === 'skipped' && state.reason === 'logged-out') {
        return 'Akun telah keluar (logout) di tab lain, sehingga ketikan saat ini tidak dicadangkan.';
    }

    return 'Ketikan terakhir Anda belum terbukti tercadangkan sebagai draf lokal.';
}

/**
 * Dialog konfirmasi ketika pengguna meninggalkan form dengan perubahan belum
 * tersimpan. Klaim "tercadangkan" hanya untuk snapshot terverifikasi yang
 * cocok dengan isi terkini; selain itu keluar adalah konfirmasi eksplisit
 * bahwa perubahan bisa hilang.
 */
export function UnsavedChangesDialog({
    open,
    autosaveState = null,
    isProcessing = false,
    onStay,
    onLeave,
}: UnsavedChangesDialogProps) {
    const isBackedUp = autosaveState?.status === 'verified-current';
    const isSafeToLeave = isBackedUp && !isProcessing;

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onStay();
                }
            }}
        >
            <DialogContent
                data-testid="unsaved-changes-dialog"
                data-autosave-state={autosaveState?.status ?? 'none'}
                data-processing={isProcessing || undefined}
            >
                <DialogHeader>
                    <DialogTitle>
                        Perubahan belum disimpan ke server
                    </DialogTitle>
                    <DialogDescription>
                        {isProcessing ? (
                            <>
                                Penyimpanan ke server sedang berjalan dan
                                hasilnya belum diketahui.
                                {isBackedUp
                                    ? ' Ketikan terakhir Anda memang tercadangkan sebagai draf lokal di perangkat ini, tetapi hasil simpan ke server belum pasti.'
                                    : ` ${unsafeReason(autosaveState)}`}{' '}
                                Tetap di halaman ini sampai proses selesai, atau
                                salin isi tulisan Anda. Jika tetap keluar
                                sekarang, perubahan Anda bisa hilang dan hasil
                                penyimpanan tidak dapat dipastikan.
                            </>
                        ) : isBackedUp ? (
                            'Ketikan terakhir Anda telah dicadangkan sebagai draf lokal di perangkat ini, tetapi belum diterbitkan atau disimpan ke server. Anda dapat memulihkannya saat kembali membuka halaman ini.'
                        ) : (
                            <>
                                {unsafeReason(autosaveState)} Tetap di halaman
                                ini untuk menyimpan ke server, atau salin isi
                                tulisan Anda sebelum keluar. Jika tetap keluar
                                sekarang, perubahan yang belum tersimpan ke
                                server bisa hilang.
                            </>
                        )}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                        type="button"
                        variant={isSafeToLeave ? 'outline' : 'default'}
                        onClick={onStay}
                        data-testid="unsaved-stay-button"
                    >
                        Tetap di halaman ini
                    </Button>
                    <Button
                        type="button"
                        variant={isSafeToLeave ? 'default' : 'destructive'}
                        onClick={onLeave}
                        data-testid="unsaved-leave-button"
                    >
                        {isSafeToLeave
                            ? 'Tinggalkan halaman'
                            : 'Keluar dan risiko kehilangan perubahan'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
