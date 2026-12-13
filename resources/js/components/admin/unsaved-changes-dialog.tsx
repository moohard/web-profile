import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type UnsavedChangesDialogProps = {
    open: boolean;
    hasLocalAutosave?: boolean;
    onStay: () => void;
    onLeave: () => void;
};

/**
 * Dialog konfirmasi ketika pengguna meninggalkan form dengan perubahan belum tersimpan.
 */
export function UnsavedChangesDialog({
    open,
    hasLocalAutosave = false,
    onStay,
    onLeave,
}: UnsavedChangesDialogProps) {
    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onStay();
                }
            }}
        >
            <DialogContent data-testid="unsaved-changes-dialog">
                <DialogHeader>
                    <DialogTitle>
                        Perubahan belum disimpan ke server
                    </DialogTitle>
                    <DialogDescription>
                        {hasLocalAutosave
                            ? 'Ketikan terakhir Anda telah dicadangkan sebagai draf lokal di perangkat ini, tetapi belum diterbitkan atau disimpan ke server. Anda dapat memulihkannya saat kembali membuka halaman ini.'
                            : 'Anda memiliki perubahan yang belum disimpan. Jika meninggalkan halaman ini sekarang, perubahan tersebut tidak akan tersimpan.'}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onStay}
                        data-testid="unsaved-stay-button"
                    >
                        Tetap di halaman ini
                    </Button>
                    <Button
                        type="button"
                        variant={hasLocalAutosave ? 'default' : 'destructive'}
                        onClick={onLeave}
                        data-testid="unsaved-leave-button"
                    >
                        Tinggalkan halaman
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
