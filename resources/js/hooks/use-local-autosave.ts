import { useCallback, useEffect, useRef, useState } from 'react';

type AutosaveBackup<T> = {
    data: T;
    savedAt: string;
};

type UseLocalAutosaveOptions = {
    /** Kunci unik (mis. "autosave:post:12" atau "autosave:post:new"). */
    key: string;
    /** ISO updated_at server; cadangan lebih lama diabaikan. null = form baru. */
    serverUpdatedAt: string | null;
    /** Simpan hanya saat true (mis. form kotor dan tak sedang submit). */
    enabled: boolean;
    /** Jeda simpan berkala (ms). Default 30 detik. */
    intervalMs?: number;
};

function readBackup<T>(key: string): AutosaveBackup<T> | null {
    if (typeof window === 'undefined') {
        return null;
    }

    try {
        const raw = window.localStorage.getItem(key);

        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw) as Partial<AutosaveBackup<T>>;

        if (typeof parsed?.savedAt !== 'string' || !('data' in parsed)) {
            return null;
        }

        return { data: parsed.data as T, savedAt: parsed.savedAt };
    } catch {
        return null;
    }
}

/**
 * Autosave lokal (localStorage) ala wp-admin: simpan snapshot berkala dan
 * saat tab disembunyikan, lalu tawarkan pulihkan bila cadangan lebih baru
 * dari data server. SSR-aman (guard window). Tidak menyentuh backend.
 */
export function useLocalAutosave<T>(
    data: T,
    {
        key,
        serverUpdatedAt,
        enabled,
        intervalMs = 30000,
    }: UseLocalAutosaveOptions,
) {
    // Cadangan dibaca sekali saat mount; hanya ditawarkan bila lebih baru
    // dari data server (perbandingan string ISO-8601).
    const [backup, setBackup] = useState<AutosaveBackup<T> | null>(() => {
        const stored = readBackup<T>(key);

        if (!stored) {
            return null;
        }

        if (serverUpdatedAt !== null && stored.savedAt <= serverUpdatedAt) {
            return null;
        }

        return stored;
    });
    const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
    const dataRef = useRef(data);
    const enabledRef = useRef(enabled);
    const lastWrittenRef = useRef<string | null>(null);

    // Sinkron ref terbaru di effect (tulis ref saat render dilarang React 19).
    useEffect(() => {
        dataRef.current = data;
        enabledRef.current = enabled;
    });

    const writeSnapshot = useCallback(() => {
        if (typeof window === 'undefined' || !enabledRef.current) {
            return;
        }

        try {
            const serialized = JSON.stringify(dataRef.current);

            // Tulis hanya bila berubah agar waktu simpan bermakna.
            if (serialized === lastWrittenRef.current) {
                return;
            }

            lastWrittenRef.current = serialized;
            const savedAt = new Date().toISOString();
            window.localStorage.setItem(
                key,
                JSON.stringify({ data: dataRef.current, savedAt }),
            );
            setLastSavedAt(savedAt);
        } catch {
            // Penyimpanan penuh/diblokir: abaikan diam-diam, form tetap jalan.
        }
    }, [key]);

    useEffect(() => {
        const timer = window.setInterval(writeSnapshot, intervalMs);

        function handleHidden() {
            if (document.visibilityState === 'hidden') {
                writeSnapshot();
            }
        }

        document.addEventListener('visibilitychange', handleHidden);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', handleHidden);
        };
    }, [writeSnapshot, intervalMs]);

    const discard = useCallback(() => {
        if (typeof window !== 'undefined') {
            window.localStorage.removeItem(key);
        }

        lastWrittenRef.current = null;
        setBackup(null);
    }, [key]);

    // Kembalikan data cadangan dan tutup tawaran; isi penyimpanan dibiarkan
    // agar tetap ada bila pengguna keluar tanpa menyimpan.
    const restore = useCallback((): T | null => {
        if (!backup) {
            return null;
        }

        setBackup(null);

        return backup.data;
    }, [backup]);

    return {
        /** Cadangan yang menunggu keputusan (null bila tak ada/kadaluarsa). */
        backup,
        /** Waktu simpan terakhir sesi ini (null bila belum pernah). */
        lastSavedAt,
        restore,
        discard,
        /** Hapus cadangan — panggil saat simpan server sukses. */
        clear: discard,
    };
}
