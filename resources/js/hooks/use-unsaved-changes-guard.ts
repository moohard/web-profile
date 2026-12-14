import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';

type UseUnsavedChangesGuardOptions = {
    /** Apakah form memiliki perubahan yang belum disimpan ke server. */
    isDirty: boolean;
    /**
     * Apakah form sedang mengirim perubahan ke server. Navigasi pengguna
     * saat processing tetap dicegat (hasil simpan belum diketahui, keluar
     * diam-diam bisa menghilangkan perubahan); submit itu sendiri dan
     * redirect-nya lolos karena method-nya bukan GET. Nilai ini diteruskan
     * ke pemanggil agar dialog memperingatkan hasil yang belum pasti.
     */
    isProcessing: boolean;
    /** Callback opsional untuk mengamankan draf lokal tepat sebelum keluar. */
    onBeforeLeave?: () => void;
};

/**
 * Menjaga pekerjaan editor agar tidak hilang saat pengguna berpindah halaman
 * atau menutup tab ketika masih ada perubahan yang belum disimpan ke server.
 */
export function useUnsavedChangesGuard({
    isDirty,
    isProcessing,
    onBeforeLeave,
}: UseUnsavedChangesGuardOptions) {
    const [pendingUrl, setPendingUrl] = useState<string | null>(null);
    const isDirtyRef = useRef(isDirty);
    const onBeforeLeaveRef = useRef(onBeforeLeave);
    const bypassRef = useRef(false);

    useEffect(() => {
        isDirtyRef.current = isDirty;
        onBeforeLeaveRef.current = onBeforeLeave;
    });

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const removeBeforeListener = router.on('before', (event) => {
            const visit = event.detail.visit;

            // Abaikan request prefetch hover dan mutasi form (POST/PUT/PATCH/DELETE/logout).
            if (visit.prefetch || visit.method.toLowerCase() !== 'get') {
                return;
            }

            if (!isDirtyRef.current || bypassRef.current) {
                return;
            }

            // Abaikan partial reload pada path yang sama.
            if (visit.url.pathname === window.location.pathname) {
                return;
            }

            // Amankan ketikan terakhir ke draf lokal sebelum meminta konfirmasi.
            onBeforeLeaveRef.current?.();
            setPendingUrl(visit.url.toString());
            event.preventDefault();

            return false;
        });

        function handleBeforeUnload(event: BeforeUnloadEvent) {
            if (!isDirtyRef.current || bypassRef.current) {
                return;
            }

            onBeforeLeaveRef.current?.();
            event.preventDefault();
        }

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            removeBeforeListener();
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, []);

    const cancelLeave = useCallback(() => {
        setPendingUrl(null);
    }, []);

    const confirmLeave = useCallback(() => {
        if (pendingUrl === null) {
            return;
        }

        const targetUrl = pendingUrl;
        onBeforeLeaveRef.current?.();
        bypassRef.current = true;
        setPendingUrl(null);
        router.visit(targetUrl, {
            onFinish: () => {
                bypassRef.current = false;
            },
        });
    }, [pendingUrl]);

    return {
        pendingUrl,
        /** Teruskan ke dialog agar status processing ikut diperingatkan. */
        isProcessing,
        cancelLeave,
        confirmLeave,
    };
}
