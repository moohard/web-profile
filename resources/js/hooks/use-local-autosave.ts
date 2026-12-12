import { useCallback, useEffect, useRef, useState } from 'react';

/** Versi skema snapshot; naikkan bila format berubah agar lama diabaikan. */
export const AUTOSAVE_SCHEMA_VERSION = 1;

/** Umur maksimum cadangan (7 hari) sebelum dianggap kedaluwarsa. */
export const AUTOSAVE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type AutosaveKind = 'post' | 'page';

type AutosaveBackup<T> = {
    data: T;
    /** Waktu simpan sebagai epoch milidetik (UTC). */
    savedAt: number;
};

type UseLocalAutosaveOptions = {
    /**
     * Kunci unik per akun — bangun via buildAutosaveKey() agar draft
     * terisolasi antar pengguna pada browser bersama.
     */
    key: string;
    /** ISO updated_at server; cadangan lebih lama diabaikan. null = baru. */
    serverUpdatedAt: string | null;
    /** Simpan hanya saat true (mis. form kotor dan tak sedang submit). */
    enabled: boolean;
    /** Jeda simpan berkala (ms). Default 30 detik. */
    intervalMs?: number;
};

/**
 * Bangun kunci penyimpanan berisi id pengguna + versi skema, mis.
 * "autosave:v1:user:7:post:12".
 */
export function buildAutosaveKey(
    userId: number,
    kind: AutosaveKind,
    recordId: number | 'new',
): string {
    return `autosave:v${AUTOSAVE_SCHEMA_VERSION}:user:${userId}:${kind}:${recordId}`;
}

/**
 * Hapus seluruh draft milik pengguna — panggil saat logout agar akun
 * berikutnya di browser bersama tak ditawari draft akun sebelumnya.
 */
export function clearAutosaveForUser(userId: number): void {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        const prefix = `:user:${userId}:`;
        const doomed: string[] = [];

        for (let i = 0; i < window.localStorage.length; i++) {
            const name = window.localStorage.key(i);

            if (
                name !== null &&
                name.startsWith('autosave:') &&
                name.includes(prefix)
            ) {
                doomed.push(name);
            }
        }

        doomed.forEach((name) => window.localStorage.removeItem(name));
    } catch {
        // Penyimpanan diblokir: abaikan, sesi server tetap berakhir normal.
    }
}

function readBackup<T>(
    key: string,
    serverUpdatedAt: string | null,
    now: number,
): AutosaveBackup<T> | null {
    if (typeof window === 'undefined') {
        return null;
    }

    let raw: string | null = null;

    try {
        raw = window.localStorage.getItem(key);
    } catch {
        return null;
    }

    if (!raw) {
        return null;
    }

    let parsed: { version?: unknown; savedAt?: unknown; data?: unknown };

    try {
        parsed = JSON.parse(raw) as {
            version?: unknown;
            savedAt?: unknown;
            data?: unknown;
        };
    } catch {
        return null;
    }

    // Tolak skema lama (savedAt string ISO / tanpa version) dan struktur
    // tak dikenal agar banner palsu tak muncul.
    if (
        parsed.version !== AUTOSAVE_SCHEMA_VERSION ||
        typeof parsed.savedAt !== 'number' ||
        !Number.isFinite(parsed.savedAt) ||
        parsed.savedAt <= 0 ||
        !('data' in parsed)
    ) {
        return null;
    }

    // Kedaluwarsa: lebih tua dari TTL.
    if (now - parsed.savedAt > AUTOSAVE_TTL_MS) {
        return null;
    }

    // Lebih lama dari data server: abaikan. Bandingkan epoch numerik —
    // perbandingan string ISO salah saat zona waktu berbeda (+07:00).
    if (serverUpdatedAt !== null) {
        const serverEpoch = Date.parse(serverUpdatedAt);

        if (!Number.isNaN(serverEpoch) && parsed.savedAt <= serverEpoch) {
            return null;
        }
    }

    return { data: parsed.data as T, savedAt: parsed.savedAt };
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
    // Cadangan dibaca saat mount; hanya ditawarkan bila lebih baru dari
    // data server (perbandingan epoch) dan belum kedaluwarsa TTL.
    const [backup, setBackup] = useState<AutosaveBackup<T> | null>(() =>
        readBackup<T>(key, serverUpdatedAt, Date.now()),
    );
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    const dataRef = useRef(data);
    const enabledRef = useRef(enabled);
    const lastWrittenRef = useRef<string | null>(null);

    // Sinkron ref terbaru di effect (tulis ref saat render dilarang React 19).
    useEffect(() => {
        dataRef.current = data;
        enabledRef.current = enabled;
    });

    // Baca ulang cadangan saat key berganti (pindah record tanpa unmount)
    // agar backup/lastSavedAt tak basi mengikuti key lama. Sinkronisasi dari
    // external store (localStorage) adalah kasus sah untuk effect; render
    // beruntun hanya terjadi saat key berganti, bukan tiap render.
    /* eslint-disable react-hooks/set-state-in-effect -- sinkronisasi localStorage saat key berganti */
    useEffect(() => {
        lastWrittenRef.current = null;
        setLastSavedAt(null);
        setBackup(readBackup<T>(key, serverUpdatedAt, Date.now()));
    }, [key, serverUpdatedAt]);
    /* eslint-enable react-hooks/set-state-in-effect */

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
            const savedAt = Date.now();
            window.localStorage.setItem(
                key,
                JSON.stringify({
                    version: AUTOSAVE_SCHEMA_VERSION,
                    data: dataRef.current,
                    savedAt,
                }),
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
            try {
                window.localStorage.removeItem(key);
            } catch {
                // Storage diblokir: tawaran tetap ditutup di bawah.
            }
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
        /** Waktu simpan terakhir sesi ini, epoch ms (null bila belum). */
        lastSavedAt,
        restore,
        discard,
        /** Hapus cadangan — panggil saat simpan server sukses. */
        clear: discard,
    };
}
