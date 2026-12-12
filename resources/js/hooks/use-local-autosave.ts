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
    /**
     * Epoch updated_at server yang menjadi dasar draft (null untuk
     * snapshot lama). Bila server kini lebih baru, ada konflik antar
     * editor — restore dapat menimpa perubahan orang lain.
     */
    baseVersion: number | null;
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
 * Kunci sinyal logout per akun — terpisah dari key draft agar tab lain
 * bisa membedakan logout dari simpan/buang biasa.
 */
export function buildLogoutKey(userId: number): string {
    return `autosave:logout:user:${userId}`;
}

/**
 * Hapus seluruh draft milik pengguna — panggil saat logout agar akun
 * berikutnya di browser bersama tak ditawari draft akun sebelumnya.
 * Menulis sinyal logout agar tab editor lain berhenti menulis draft.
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

        // Sinyal lintas tab (event storage hanya fire antar-tab).
        window.localStorage.setItem(buildLogoutKey(userId), String(Date.now()));
    } catch {
        // Penyimpanan diblokir: abaikan, sesi server tetap berakhir normal.
    }
}

/** Ambil userId dari key draft; null bila format tak dikenal. */
function userIdFromKey(key: string): number | null {
    const match = /^autosave:v\d+:user:(\d+):/.exec(key);

    if (match === null || match[1] === undefined) {
        return null;
    }

    const id = Number(match[1]);

    return Number.isInteger(id) ? id : null;
}

/** Urai ISO server ke epoch; null bila kosong/tak valid. */
function parseEpoch(value: string | null): number | null {
    if (value === null) {
        return null;
    }

    const epoch = Date.parse(value);

    return Number.isNaN(epoch) ? null : epoch;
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

    let parsed: unknown;

    try {
        parsed = JSON.parse(raw) as unknown;
    } catch {
        return null;
    }

    // JSON valid tapi bukan objek snapshot (null, array, string, angka)
    // ditolak sebelum field diakses — `null.version` melempar TypeError.
    if (
        typeof parsed !== 'object' ||
        parsed === null ||
        Array.isArray(parsed)
    ) {
        return null;
    }

    const snapshot = parsed as {
        version?: unknown;
        savedAt?: unknown;
        baseVersion?: unknown;
        data?: unknown;
    };

    // Tolak skema lama (savedAt string ISO / tanpa version) dan struktur
    // tak dikenal agar banner palsu tak muncul.
    if (
        snapshot.version !== AUTOSAVE_SCHEMA_VERSION ||
        typeof snapshot.savedAt !== 'number' ||
        !Number.isFinite(snapshot.savedAt) ||
        snapshot.savedAt <= 0 ||
        !('data' in snapshot)
    ) {
        return null;
    }

    // baseVersion opsional (snapshot lama tak punya); bila ada harus epoch
    // valid, kalau tidak snapshot ditolak.
    let baseVersion: number | null = null;

    if (snapshot.baseVersion !== undefined && snapshot.baseVersion !== null) {
        if (
            typeof snapshot.baseVersion !== 'number' ||
            !Number.isFinite(snapshot.baseVersion) ||
            snapshot.baseVersion <= 0
        ) {
            return null;
        }

        baseVersion = snapshot.baseVersion;
    }

    // Kedaluwarsa: lebih tua dari TTL — hapus dari storage agar tak
    // menumpuk, bukan sekadar diabaikan.
    if (now - snapshot.savedAt > AUTOSAVE_TTL_MS) {
        try {
            window.localStorage.removeItem(key);
        } catch {
            // Abaikan; snapshot tetap ditolak di bawah.
        }

        return null;
    }

    // Fallback savedAt HANYA untuk snapshot lama tanpa baseVersion.
    // Snapshot ber-baseVersion dipertahankan dalam TTL walau tersimpan
    // sebelum update server — perubahan server bukan bukti draft lokal
    // sudah tersimpan; hasConflict yang memberi peringatan.
    if (baseVersion === null && serverUpdatedAt !== null) {
        const serverEpoch = Date.parse(serverUpdatedAt);

        // Bandingkan epoch numerik — perbandingan string ISO salah saat
        // zona waktu berbeda (+07:00).
        if (!Number.isNaN(serverEpoch) && snapshot.savedAt <= serverEpoch) {
            return null;
        }
    }

    return {
        data: snapshot.data as T,
        savedAt: snapshot.savedAt,
        baseVersion,
    };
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
    const backupRef = useRef(backup);
    const lastWrittenRef = useRef<string | null>(null);
    // True bila key dihapus dari tab lain (logout lintas tab) — hentikan
    // tulis permanen agar draft tak bangkit lagi di tab ini.
    const killedRef = useRef(false);
    // Epoch serverUpdatedAt saat sesi dimulai — dasar versi draft ini.
    const baseEpochRef = useRef<number | null>(parseEpoch(serverUpdatedAt));
    // Dasar versi draft yang sudah direstore — konflik tampil sampai
    // simpan (clear) atau buang eksplisit. State agar UI ikut render.
    const [restoredBase, setRestoredBase] = useState<number | null>(null);

    // Sinkron ref terbaru di effect (tulis ref saat render dilarang React 19).
    useEffect(() => {
        dataRef.current = data;
        enabledRef.current = enabled;
        backupRef.current = backup;
    });

    // Baca ulang cadangan saat key berganti (pindah record tanpa unmount)
    // agar backup/lastSavedAt tak basi mengikuti key lama. Sinkronisasi dari
    // external store (localStorage) adalah kasus sah untuk effect; render
    // beruntun hanya terjadi saat key berganti, bukan tiap render.
    /* eslint-disable react-hooks/set-state-in-effect -- sinkronisasi localStorage saat key berganti */
    useEffect(() => {
        lastWrittenRef.current = null;
        killedRef.current = false;
        baseEpochRef.current = parseEpoch(serverUpdatedAt);
        setRestoredBase(null);
        setLastSavedAt(null);
        setBackup(readBackup<T>(key, serverUpdatedAt, Date.now()));
    }, [key, serverUpdatedAt]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const writeSnapshot = useCallback(() => {
        if (typeof window === 'undefined' || !enabledRef.current) {
            return;
        }

        // Jangan timpa backup yang belum diputuskan pengguna (banner masih
        // terbuka) — tulis lagi setelah Pulihkan/Buang.
        if (backupRef.current !== null) {
            return;
        }

        // Key dihapus dari tab lain (logout lintas tab): berhenti menulis.
        if (killedRef.current) {
            return;
        }

        try {
            const serialized = JSON.stringify(dataRef.current);

            // Tulis hanya bila berubah agar waktu simpan bermakna.
            if (serialized === lastWrittenRef.current) {
                return;
            }

            const savedAt = Date.now();
            window.localStorage.setItem(
                key,
                JSON.stringify({
                    version: AUTOSAVE_SCHEMA_VERSION,
                    data: dataRef.current,
                    savedAt,
                    baseVersion: baseEpochRef.current,
                }),
            );
            // Tandai SETELAH tulis sukses agar kegagalan bisa dicoba lagi.
            lastWrittenRef.current = serialized;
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

        // Event storage hanya fire antar-tab. Hanya sinyal logout akun
        // sendiri yang mematikan autosave — penghapusan draft biasa
        // (simpan/buang tab lain) tidak.
        const logoutKey = (() => {
            const ownerId = userIdFromKey(key);

            return ownerId === null ? null : buildLogoutKey(ownerId);
        })();

        function handleStorage(event: StorageEvent) {
            if (
                logoutKey !== null &&
                event.key === logoutKey &&
                event.newValue !== null
            ) {
                killedRef.current = true;
            }
        }

        document.addEventListener('visibilitychange', handleHidden);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', handleHidden);
            window.removeEventListener('storage', handleStorage);
        };
    }, [writeSnapshot, intervalMs, key]);

    const discard = useCallback(() => {
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.removeItem(key);
            } catch {
                // Storage diblokir: tawaran tetap ditutup di bawah.
            }
        }

        lastWrittenRef.current = null;
        setRestoredBase(null);
        setBackup(null);
    }, [key]);

    // Kembalikan data cadangan dan tutup tawaran; isi penyimpanan dibiarkan
    // agar tetap ada bila pengguna keluar tanpa menyimpan. Dasar versi asal
    // dipertahankan agar autosave ulang tak menghapus jejak konflik.
    const restore = useCallback((): T | null => {
        if (!backup) {
            return null;
        }

        baseEpochRef.current = backup.baseVersion;
        setRestoredBase(backup.baseVersion);
        setBackup(null);

        return backup.data;
    }, [backup]);

    // Konflik antar editor: server kini lebih baru dari versi dasar draft
    // — baik dari backup pending maupun draft yang sudah direstore.
    const serverEpoch = parseEpoch(serverUpdatedAt);
    const backupConflict =
        backup !== null &&
        backup.baseVersion !== null &&
        serverEpoch !== null &&
        serverEpoch > backup.baseVersion;
    const restoredConflict =
        restoredBase !== null &&
        serverEpoch !== null &&
        serverEpoch > restoredBase;
    const hasConflict = backupConflict || restoredConflict;
    // Snapshot lama tanpa baseVersion di record tersimpan: konflik tak
    // dapat dipastikan — tandai agar pengguna membandingkan manual.
    const baseUnknown =
        backup !== null && backup.baseVersion === null && serverEpoch !== null;

    return {
        /** Cadangan yang menunggu keputusan (null bila tak ada/kadaluarsa). */
        backup,
        /** Waktu simpan terakhir sesi ini, epoch ms (null bila belum). */
        lastSavedAt,
        /** True bila server berubah setelah versi dasar draft dibuat. */
        hasConflict,
        /** True bila dasar versi draft tak dikenal (snapshot lama). */
        baseUnknown,
        restore,
        discard,
        /** Hapus cadangan — panggil saat simpan server sukses. */
        clear: discard,
    };
}
