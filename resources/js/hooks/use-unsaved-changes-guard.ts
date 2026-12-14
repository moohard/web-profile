import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AutosaveFlushResult } from '@/hooks/use-local-autosave';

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
    /**
     * Apakah dialog saat ini merender klaim draf lokal tercadangkan (aman).
     * Bila false, tombol keluar sudah berupa konfirmasi risiko kehilangan data.
     */
    isAutosaveSafe?: boolean;
    /**
     * Callback opsional untuk mengamankan draf lokal tepat sebelum keluar.
     * Bila mengembalikan AutosaveFlushResult, hasil flush final diperiksa
     * sebelum navigasi benar-benar dijalankan.
     */
    onBeforeLeave?: () => AutosaveFlushResult | void;
};

function isVerifiedFlushResult(result: AutosaveFlushResult | void): boolean {
    return (
        result !== undefined &&
        (result.status === 'verified' || result.status === 'already-current')
    );
}

/**
 * Menjaga pekerjaan editor agar tidak hilang saat pengguna berpindah halaman
 * atau menutup tab ketika masih ada perubahan yang belum disimpan ke server.
 */
export function useUnsavedChangesGuard({
    isDirty,
    isProcessing,
    isAutosaveSafe,
    onBeforeLeave,
}: UseUnsavedChangesGuardOptions) {
    const [pendingUrl, setPendingUrl] = useState<string | null>(null);
    const isDirtyRef = useRef(isDirty);
    const isProcessingRef = useRef(isProcessing);
    const isAutosaveSafeRef = useRef(isAutosaveSafe);
    const onBeforeLeaveRef = useRef(onBeforeLeave);
    const bypassRef = useRef(false);
    // True hanya bila dialog dibuka dalam mode "aman" (flush awal terverifikasi
    // dan tidak sedang processing) serta belum beralih ke peringatan risiko.
    const dialogSafeConsentOnlyRef = useRef(false);

    useEffect(() => {
        isDirtyRef.current = isDirty;
        isProcessingRef.current = isProcessing;
        isAutosaveSafeRef.current = isAutosaveSafe;
        onBeforeLeaveRef.current = onBeforeLeave;

        if (isProcessing || isAutosaveSafe === false) {
            dialogSafeConsentOnlyRef.current = false;
        }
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
            const initialFlush = onBeforeLeaveRef.current?.();
            dialogSafeConsentOnlyRef.current =
                !isProcessingRef.current && isVerifiedFlushResult(initialFlush);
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
        dialogSafeConsentOnlyRef.current = false;
        setPendingUrl(null);
    }, []);

    const confirmLeave = useCallback(() => {
        if (pendingUrl === null) {
            return;
        }

        const targetUrl = pendingUrl;
        const userConsentedOnlyToSafeLeave =
            dialogSafeConsentOnlyRef.current &&
            !isProcessingRef.current &&
            (isAutosaveSafeRef.current ?? true);
        const finalFlush = onBeforeLeaveRef.current?.();
        const finalFlushIsSafe =
            !isProcessingRef.current && isVerifiedFlushResult(finalFlush);

        // Bila dialog awal mengklaim draf aman tetapi flush konfirmasi final
        // ternyata gagal/skipped (mis. storage gagal, snapshot tertimpa tab
        // lain, atau logout lintas tab), jangan keluar diam-diam: perbarui
        // dialog ke peringatan risiko dan minta konfirmasi eksplisit. Jika
        // pengguna sebelumnya sudah menekan tombol risiko, lanjut tanpa loop.
        if (userConsentedOnlyToSafeLeave && !finalFlushIsSafe) {
            dialogSafeConsentOnlyRef.current = false;

            return;
        }

        dialogSafeConsentOnlyRef.current = false;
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
