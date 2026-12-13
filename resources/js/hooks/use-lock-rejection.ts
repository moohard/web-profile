import { usePage } from '@inertiajs/react';
import { useState } from 'react';

/**
 * Pesan penolakan lock_version untuk ditampilkan form ber-locking.
 *
 * Penolakan tiba lewat dua jalur:
 *  - submit sesi ini — error useForm, termasuk setelah redirect back;
 *  - props halaman — tab pra-deploy (form lama tanpa token) ditolak →
 *    redirect back → 409 versi aset → full reload. Error sesi bertahan
 *    melewati reload itu, tetapi useForm tidak mengisi error dari props,
 *    jadi tanpa membacanya pesan server tidak pernah tampil.
 *
 * Error dari props halaman berumur satu keputusan: submit atau rebase baru
 * menghapusnya, karena form kini memegang token server.
 */
export function useLockRejection(formLockError: string | undefined): {
    /** Pesan yang tampil; undefined bila form tidak ditolak. */
    lockError: string | undefined;
    /** Hapus penolakan yang dibawa halaman — panggil saat submit/rebase. */
    clearPageLockError: () => void;
} {
    const pageErrors = usePage().props.errors;
    const [pageLockError, setPageLockError] = useState<string | undefined>(
        pageErrors.lock_version,
    );

    return {
        lockError: formLockError ?? pageLockError,
        clearPageLockError: () => setPageLockError(undefined),
    };
}
