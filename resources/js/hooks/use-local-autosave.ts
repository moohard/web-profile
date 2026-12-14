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
    /**
     * Token lock_version server yang menjadi dasar draft. 0 adalah nilai
     * valid; null berarti tak diketahui (snapshot lama / record baru).
     * Bila diketahui, token — bukan timestamp — adalah sumber kebenaran
     * konflik karena presisi detik timestamp bisa menyembunyikan update.
     */
    baseLockVersion: number | null;
};

type UseLocalAutosaveOptions = {
    /**
     * Kunci unik per akun — bangun via buildAutosaveKey() agar draft
     * terisolasi antar pengguna pada browser bersama.
     */
    key: string;
    /** ISO updated_at server; cadangan lebih lama diabaikan. null = baru. */
    serverUpdatedAt: string | null;
    /**
     * Token lock_version server kini (null untuk record baru / tak ada
     * locking). Wajib diisi form ber-locking agar konflik antar editor
     * terdeteksi presisi walau update terjadi dalam detik yang sama.
     */
    serverLockVersion?: number | null;
    /** Simpan hanya saat true (mis. form kotor dan tak sedang submit). */
    enabled: boolean;
    /** Jeda simpan berkala (ms). Default 30 detik. */
    intervalMs?: number;
};

/** Alasan flush/penulisan snapshot tidak menulis apa pun. */
export type AutosaveSkipReason =
    'disabled' | 'backup-pending' | 'logged-out' | 'suppressed' | 'unavailable';

/** Alasan penulisan snapshot dicoba tetapi tidak terverifikasi di storage. */
export type AutosaveFailureReason =
    'storage-error' | 'verification-failed' | 'serialization-error';

/**
 * Hasil satu upaya flush. Hanya `verified`/`already-current` yang boleh
 * diklaim sebagai "ketikan tercadangkan" — dan hanya selama `fingerprint`
 * masih sama dengan isi form saat ini. `skipped`/`failed` berarti isi
 * terkini TIDAK terbukti ada di penyimpanan lokal.
 */
export type AutosaveFlushResult =
    | { status: 'verified'; savedAt: number; fingerprint: string }
    | { status: 'already-current'; savedAt: number; fingerprint: string }
    | {
          status: 'skipped';
          reason: AutosaveSkipReason;
          fingerprint: string | null;
      }
    | {
          status: 'failed';
          reason: AutosaveFailureReason;
          fingerprint: string | null;
      };

/**
 * Keadaan cadangan relatif terhadap isi form SAAT INI (bukan snapshot lama).
 * `stale` = ada snapshot terverifikasi, tetapi ketikan sesudahnya belum
 * tercadangkan. Dialog/indikator wajib memakai ini, bukan lastSavedAt saja.
 */
export type AutosaveSnapshotState =
    | { status: 'verified-current'; savedAt: number }
    | { status: 'stale'; savedAt: number }
    | { status: 'skipped'; reason: AutosaveSkipReason }
    | { status: 'failed'; reason: AutosaveFailureReason }
    | { status: 'none' };

/** Fingerprint isi = serialisasi JSON persis yang ditulis ke snapshot. */
function fingerprintOf(value: unknown): string | null {
    try {
        return JSON.stringify(value) ?? null;
    } catch {
        return null;
    }
}

/**
 * Verifikasi snapshot di storage benar-benar memuat fingerprint ini DAN
 * masih layak dipulihkan menurut aturan yang sama persis dengan readBackup()
 * (skema, savedAt valid, belum lewat TTL 7 hari, baseVersion & baseLockVersion
 * valid, aturan fallback serverEpoch, serta kecocokan token lock sesi).
 * Mengembalikan savedAt snapshot bila lolos semua syarat, null bila tidak.
 */
function verifiedSnapshotSavedAt(
    key: string,
    fingerprint: string,
    serverEpoch: number | null,
    now: number,
    expectedLockBase?: number | null,
): number | null {
    const snapshot = readRecoverableSnapshot<unknown>(
        key,
        serverEpoch,
        now,
        false,
    );

    if (snapshot === null) {
        return null;
    }

    if (fingerprintOf(snapshot.data) !== fingerprint) {
        return null;
    }

    if (
        expectedLockBase !== undefined &&
        snapshot.baseLockVersion !== expectedLockBase
    ) {
        return null;
    }

    return snapshot.savedAt;
}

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

/** Pembeda antar-sinyal dalam tab yang sama — tetap unik walau jam dan Math.random beku. */
let logoutSignalSequence = 0;

/**
 * Terbitkan sinyal logout akun — tab editor lain berhenti menulis begitu
 * sinyal muncul atau berubah (lihat hasLoggedOutSince). Bukan timestamp saja:
 * dua logout dalam milidetik yang sama akan menghasilkan nilai identik,
 * sehingga perubahannya (tanda "logout terjadi") tak terdeteksi.
 */
function publishLogoutSignal(userId: number): void {
    logoutSignalSequence += 1;

    const random =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : Math.random().toString(36).slice(2);
    const signal = `${Date.now().toString(36)}-${logoutSignalSequence.toString(36)}-${random}`;

    window.localStorage.setItem(buildLogoutKey(userId), signal);
}

/**
 * Terbitkan sinyal logout; false bila storage menolak (quota penuh atau
 * diblokir). removeItem biasanya tetap bisa saat setItem gagal, jadi
 * kegagalan di sini tak boleh membatalkan pembersihan draft.
 */
function tryPublishLogoutSignal(userId: number): boolean {
    try {
        publishLogoutSignal(userId);

        return true;
    } catch {
        return false;
    }
}

/** Hapus draft sebisanya; tak pernah melempar agar logout tak gagal. */
function tryRemoveDraftsForUser(userId: number): void {
    try {
        removeDraftsForUser(userId);
    } catch {
        // Penyimpanan diblokir: abaikan, sesi server tetap berakhir normal.
    }
}

/** Hapus seluruh key draft milik pengguna; sinyal logout dibiarkan. */
function removeDraftsForUser(userId: number): void {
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
}

/**
 * Hapus seluruh draft milik pengguna — panggil saat logout agar akun
 * berikutnya di browser bersama tak ditawari draft akun sebelumnya.
 *
 * Sinyal logout diterbitkan SEBELUM pembersihan. localStorage bukan
 * transaksi lintas tab: tab editor yang baru resume bisa lolos pemeriksaan
 * sinyal lalu menulis snapshot di sela pembersihan, dan snapshot itu tak
 * pernah dibersihkan. Dengan urutan ini penulisan tersebut melihat sinyal
 * baru saat memeriksa ulang setelah tulis (lihat writeSnapshot) dan
 * menghapus snapshot-nya sendiri.
 *
 * Penerbitan dan pembersihan ditangani terpisah: bila sinyal gagal
 * (mis. QuotaExceededError saat storage penuh), pembersihan tetap dicoba
 * karena removeItem biasanya tetap bisa. Pembersihan membebaskan ruang,
 * jadi sinyal dicoba lagi; bila berhasil, pembersihan diulang sekali untuk
 * menutup celah tulisan yang mendarat di sela kegagalan dan retry. Bila
 * storage benar-benar diblokir, semuanya best effort dan tak pernah
 * menggagalkan logout server.
 */
export function clearAutosaveForUser(userId: number): void {
    if (typeof window === 'undefined') {
        return;
    }

    const published = tryPublishLogoutSignal(userId);

    tryRemoveDraftsForUser(userId);

    if (!published && tryPublishLogoutSignal(userId)) {
        tryRemoveDraftsForUser(userId);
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

/** Kunci sinyal logout milik pemilik draft; null bila key tak dikenal. */
function logoutKeyFor(key: string): string | null {
    const ownerId = userIdFromKey(key);

    return ownerId === null ? null : buildLogoutKey(ownerId);
}

/** Nilai sinyal logout kini (null bila belum pernah logout / storage diblokir). */
function readLogoutSignal(logoutKey: string | null): string | null {
    if (typeof window === 'undefined' || logoutKey === null) {
        return null;
    }

    try {
        return window.localStorage.getItem(logoutKey);
    } catch {
        return null;
    }
}

/**
 * True bila sinyal logout akun sendiri muncul atau berubah sejak sesi dimulai.
 * Tab yang tertidur bisa menerima event storage lebih lambat dari timer yang
 * tertunggak, jadi penulisan snapshot tak boleh hanya mengandalkan event.
 */
function hasLoggedOutSince(startSignal: string | null, key: string): boolean {
    const current = readLogoutSignal(logoutKeyFor(key));

    return current !== null && current !== startSignal;
}

/** Urai ISO server ke epoch; null bila kosong/tak valid. */
function parseEpoch(value: string | null): number | null {
    if (value === null) {
        return null;
    }

    const epoch = Date.parse(value);

    return Number.isNaN(epoch) ? null : epoch;
}

/**
 * Validator tunggal kelayakan pemulihan snapshot — dipakai bersama oleh
 * readBackup() saat mount dan verifiedSnapshotSavedAt() saat dedup/flush,
 * sehingga tidak pernah ada snapshot yang diklaim already-current padahal
 * akan ditolak atau dihapus saat halaman dimuat ulang.
 */
function readRecoverableSnapshot<T>(
    key: string,
    serverEpoch: number | null,
    now: number,
    removeIfExpired: boolean,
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
        baseLockVersion?: unknown;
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

    // baseLockVersion opsional (snapshot lama tak punya); 0 valid, bila
    // ada harus integer >= 0, kalau tidak snapshot ditolak.
    let baseLockVersion: number | null = null;

    if (
        snapshot.baseLockVersion !== undefined &&
        snapshot.baseLockVersion !== null
    ) {
        if (
            typeof snapshot.baseLockVersion !== 'number' ||
            !Number.isInteger(snapshot.baseLockVersion) ||
            snapshot.baseLockVersion < 0
        ) {
            return null;
        }

        baseLockVersion = snapshot.baseLockVersion;
    }

    // Kedaluwarsa: lebih tua dari TTL.
    if (now - snapshot.savedAt > AUTOSAVE_TTL_MS) {
        if (removeIfExpired) {
            try {
                window.localStorage.removeItem(key);
            } catch {
                // Abaikan; snapshot tetap ditolak di bawah.
            }
        }

        return null;
    }

    // Fallback savedAt HANYA untuk snapshot lama tanpa baseVersion.
    // Snapshot ber-baseVersion dipertahankan dalam TTL walau tersimpan
    // sebelum update server — perubahan server bukan bukti draft lokal
    // sudah tersimpan; hasConflict yang memberi peringatan.
    if (
        baseVersion === null &&
        serverEpoch !== null &&
        snapshot.savedAt <= serverEpoch
    ) {
        return null;
    }

    return {
        data: snapshot.data as T,
        savedAt: snapshot.savedAt,
        baseVersion,
        baseLockVersion,
    };
}

function readBackup<T>(
    key: string,
    serverEpoch: number | null,
    now: number,
): AutosaveBackup<T> | null {
    return readRecoverableSnapshot<T>(key, serverEpoch, now, true);
}

function currentTimestampMs(): number {
    return Date.now();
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
        serverLockVersion = null,
        enabled,
        intervalMs = 30000,
    }: UseLocalAutosaveOptions,
) {
    // Cadangan dibaca saat mount; hanya ditawarkan bila lebih baru dari
    // data server (perbandingan epoch) dan belum kedaluwarsa TTL.
    const [backup, setBackup] = useState<AutosaveBackup<T> | null>(() =>
        readBackup<T>(key, parseEpoch(serverUpdatedAt), Date.now()),
    );
    const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
    // Hasil upaya tulis terakhir beserta fingerprint isinya — dasar klaim
    // aman/tidak pada dialog & indikator (lihat snapshotState di bawah).
    const [lastFlushResult, setLastFlushResult] =
        useState<AutosaveFlushResult | null>(null);
    const dataRef = useRef(data);
    const enabledRef = useRef(enabled);
    const backupRef = useRef(backup);
    const lastWrittenRef = useRef<string | null>(null);
    // Data terakhir yang sengaja dibersihkan (clear setelah simpan sukses atau
    // discard buang draf). Mencegah flush/pagehide/unmount menghidupkan ulang
    // draf yang sama, namun otomatis gugur begitu pengguna mengetik isi baru.
    const suppressedSerializedRef = useRef<string | null>(null);
    // True bila key dihapus dari tab lain (logout lintas tab) — hentikan
    // tulis permanen agar draft tak bangkit lagi di tab ini.
    const killedRef = useRef(false);
    // Nilai sinyal logout saat sesi dimulai. Hanya sinyal yang muncul atau
    // berubah SETELAH titik ini yang berarti akun keluar selama sesi ini;
    // sinyal sisa logout dari sesi sebelumnya diabaikan.
    const logoutSignalAtStartRef = useRef<string | null>(null);
    // Epoch serverUpdatedAt saat sesi dimulai — dasar versi draft ini.
    const baseEpochRef = useRef<number | null>(parseEpoch(serverUpdatedAt));
    // Token server saat sesi dimulai — dasar token draft ini. 0 valid.
    const baseLockRef = useRef<number | null>(serverLockVersion);
    // Epoch + token server kini — untuk rebase eksplisit. Disinkron tiap
    // render via effect agar rebase memakai nilai terbaru.
    const serverEpochRef = useRef<number | null>(parseEpoch(serverUpdatedAt));
    const serverLockRef = useRef<number | null>(serverLockVersion);
    // Dasar versi draft yang sudah direstore — konflik tampil sampai
    // simpan (clear), buang, atau rebase eksplisit. State agar UI render.
    const [restoredBase, setRestoredBase] = useState<number | null>(null);
    const [restoredLockBase, setRestoredLockBase] = useState<number | null>(
        null,
    );
    // True sejak restore sampai buang/ganti record — penanda bahwa dasar
    // draft berasal dari snapshot, sehingga layak dinilai unknown/konflik.
    const [restored, setRestored] = useState(false);

    // Sinkron ref terbaru di effect (tulis ref saat render dilarang React 19).
    useEffect(() => {
        dataRef.current = data;
        enabledRef.current = enabled;
        backupRef.current = backup;
        serverEpochRef.current = parseEpoch(serverUpdatedAt);
        serverLockRef.current = serverLockVersion;
    });

    // Baca ulang cadangan saat key berganti (pindah record tanpa unmount)
    // agar backup/lastSavedAt tak basi mengikuti key lama. Sinkronisasi dari
    // external store (localStorage) adalah kasus sah untuk effect; render
    // beruntun hanya terjadi saat key berganti, bukan tiap render.
    //
    // Props versi server SENGAJA bukan dependensi: redirect back setelah
    // submit ditolak membawa lock_version/updated_at baru sementara isi form
    // masih berbasis token lama. Memajukan dasar draft di titik itu membuat
    // snapshot berikutnya mengklaim token yang tak mendasari kontennya, dan
    // restore setelah reload bisa menimpa editor lain tanpa rebase eksplisit.
    // Dasar hanya maju saat mount, ganti record, restore, atau rebase.
    /* eslint-disable react-hooks/set-state-in-effect -- sinkronisasi localStorage saat key berganti */
    useEffect(() => {
        lastWrittenRef.current = null;
        suppressedSerializedRef.current = null;
        killedRef.current = false;
        logoutSignalAtStartRef.current = readLogoutSignal(logoutKeyFor(key));
        baseEpochRef.current = serverEpochRef.current;
        baseLockRef.current = serverLockRef.current;
        setRestored(false);
        setRestoredBase(null);
        setRestoredLockBase(null);
        setLastSavedAt(null);
        setLastFlushResult(null);
        setBackup(readBackup<T>(key, serverEpochRef.current, Date.now()));
    }, [key]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const performWrite = useCallback(
        (skipStateUpdate: boolean): AutosaveFlushResult => {
            // Catat hasil untuk dialog/indikator (kecuali unmount: komponen
            // sudah dilepas, setState tak berguna). Dedup agar interval
            // berkala dengan hasil sama tak memicu render berulang.
            const record = (
                result: AutosaveFlushResult,
            ): AutosaveFlushResult => {
                if (!skipStateUpdate) {
                    setLastFlushResult((previous) =>
                        previous !== null &&
                        previous.status === result.status &&
                        previous.fingerprint === result.fingerprint &&
                        ('savedAt' in previous && 'savedAt' in result
                            ? previous.savedAt === result.savedAt
                            : 'reason' in previous && 'reason' in result
                              ? previous.reason === result.reason
                              : false)
                            ? previous
                            : result,
                    );

                    if (
                        result.status === 'verified' ||
                        result.status === 'already-current'
                    ) {
                        setLastSavedAt(result.savedAt);
                    }
                }

                return result;
            };

            if (typeof window === 'undefined') {
                return record({
                    status: 'skipped',
                    reason: 'unavailable',
                    fingerprint: fingerprintOf(dataRef.current),
                });
            }

            const serialized = fingerprintOf(dataRef.current);

            if (serialized === null) {
                return record({
                    status: 'failed',
                    reason: 'serialization-error',
                    fingerprint: null,
                });
            }

            // Logout lintas tab: berhenti menulis dan jangan klaim aman,
            // walau snapshot lama mungkin masih ada — pembersihan logout
            // dapat menghapusnya kapan saja. Selain event storage — yang
            // bisa tiba terlambat pada tab yang tertidur — periksa sinyal
            // langsung dari storage agar draft tak bangkit lagi di tab ini.
            if (
                killedRef.current ||
                hasLoggedOutSince(logoutSignalAtStartRef.current, key)
            ) {
                killedRef.current = true;

                return record({
                    status: 'skipped',
                    reason: 'logged-out',
                    fingerprint: serialized,
                });
            }

            // Jangan timpa backup yang belum diputuskan pengguna (banner
            // masih terbuka) — tulis lagi setelah Pulihkan/Buang. Satu-
            // satunya pengecualian aman: isi form persis sama dengan backup
            // pending dan terverifikasi di storage, jadi ketikan terkini
            // memang sudah tercadangkan sebagai backup itu sendiri.
            if (backupRef.current !== null) {
                const now = Date.now();
                const backupSavedAt =
                    fingerprintOf(backupRef.current.data) === serialized
                        ? verifiedSnapshotSavedAt(
                              key,
                              serialized,
                              serverEpochRef.current,
                              now,
                              backupRef.current.baseLockVersion,
                          )
                        : null;

                if (backupSavedAt !== null) {
                    lastWrittenRef.current = serialized;

                    return record({
                        status: 'already-current',
                        savedAt: backupSavedAt,
                        fingerprint: serialized,
                    });
                }

                return record({
                    status: 'skipped',
                    reason: 'backup-pending',
                    fingerprint: serialized,
                });
            }

            // Jangan hidupkan ulang data yang baru saja disimpan ke server
            // atau sengaja dibuang pengguna sampai ada perubahan baru.
            // Isi yang ditekan ini TIDAK diklaim tercadangkan: ia memang
            // sengaja tidak ada di storage.
            if (suppressedSerializedRef.current !== null) {
                if (serialized === suppressedSerializedRef.current) {
                    return record({
                        status: 'skipped',
                        reason: 'suppressed',
                        fingerprint: serialized,
                    });
                }

                suppressedSerializedRef.current = null;
            }

            // Autosave nonaktif (mis. submit sedang berjalan): hanya aman
            // bila snapshot terverifikasi di storage persis memuat isi
            // terkini dan belum melewati TTL / syarat recoverability.
            if (!enabledRef.current) {
                const savedAt =
                    lastWrittenRef.current === serialized
                        ? verifiedSnapshotSavedAt(
                              key,
                              serialized,
                              serverEpochRef.current,
                              Date.now(),
                              baseLockRef.current,
                          )
                        : null;

                return record(
                    savedAt !== null
                        ? {
                              status: 'already-current',
                              savedAt,
                              fingerprint: serialized,
                          }
                        : {
                              status: 'skipped',
                              reason: 'disabled',
                              fingerprint: serialized,
                          },
                );
            }

            // Isi tak berubah sejak tulis terakhir: tetap verifikasi
            // baca-ulang (termasuk TTL & validitas token), karena snapshot
            // bisa terhapus/ditimpa tab lain atau kedaluwarsa. Bila tak
            // terverifikasi, lanjut menulis ulang (refresh) di bawah.
            if (lastWrittenRef.current === serialized) {
                const savedAt = verifiedSnapshotSavedAt(
                    key,
                    serialized,
                    serverEpochRef.current,
                    Date.now(),
                    baseLockRef.current,
                );

                if (savedAt !== null) {
                    return record({
                        status: 'already-current',
                        savedAt,
                        fingerprint: serialized,
                    });
                }
            }

            try {
                const savedAt = Date.now();
                const written = JSON.stringify({
                    version: AUTOSAVE_SCHEMA_VERSION,
                    data: dataRef.current,
                    savedAt,
                    baseVersion: baseEpochRef.current,
                    baseLockVersion: baseLockRef.current,
                });

                window.localStorage.setItem(key, written);

                // Periksa ulang SETELAH tulis: logout bisa terjadi di sela
                // pemeriksaan di atas dan penulisan ini, sehingga snapshot
                // tercatat sesudah pembersihan draft. Hapus hanya bila isinya
                // masih persis tulisan ini — snapshot milik sesi baru (ditulis
                // tab lain setelah logout) tak boleh ikut terhapus. Ini best
                // effort lintas tab, bukan penghapusan atomik.
                if (hasLoggedOutSince(logoutSignalAtStartRef.current, key)) {
                    killedRef.current = true;

                    if (window.localStorage.getItem(key) === written) {
                        window.localStorage.removeItem(key);
                    }

                    return record({
                        status: 'skipped',
                        reason: 'logged-out',
                        fingerprint: serialized,
                    });
                }

                // Baca-ulang: setItem yang tak melempar belum membuktikan
                // snapshot utuh (tab lain bisa menimpa di sela). Hanya
                // tulisan persis ini yang boleh diklaim terverifikasi.
                if (window.localStorage.getItem(key) !== written) {
                    return record({
                        status: 'failed',
                        reason: 'verification-failed',
                        fingerprint: serialized,
                    });
                }

                // Tandai SETELAH tulis terverifikasi agar kegagalan bisa
                // dicoba lagi pada flush/interval berikutnya.
                lastWrittenRef.current = serialized;

                return record({
                    status: 'verified',
                    savedAt,
                    fingerprint: serialized,
                });
            } catch {
                // Penyimpanan penuh/diblokir: form tetap jalan, tetapi
                // status gagal wajib terlihat — jangan klaim tercadangkan.
                return record({
                    status: 'failed',
                    reason: 'storage-error',
                    fingerprint: serialized,
                });
            }
        },
        [key],
    );

    const writeSnapshot = useCallback(
        (): AutosaveFlushResult => performWrite(false),
        [performWrite],
    );

    useEffect(() => {
        const timer = window.setInterval(writeSnapshot, intervalMs);

        function handleHidden() {
            if (document.visibilityState === 'hidden') {
                writeSnapshot();
            }
        }

        function handlePageLeave() {
            writeSnapshot();
        }

        // Event storage hanya fire antar-tab. Hanya sinyal logout akun
        // sendiri yang mematikan autosave — penghapusan draft biasa
        // (simpan/buang tab lain) tidak.
        const logoutKey = logoutKeyFor(key);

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
        window.addEventListener('pagehide', handlePageLeave);
        window.addEventListener('popstate', handlePageLeave);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', handleHidden);
            window.removeEventListener('pagehide', handlePageLeave);
            window.removeEventListener('popstate', handlePageLeave);
            window.removeEventListener('storage', handleStorage);
        };
    }, [writeSnapshot, intervalMs, key]);

    // Amankan ketikan <30 detik terakhir saat editor dilepas (mis. navigasi
    // Inertia internal), tetap melewati seluruh guard simpan/buang/logout.
    useEffect(() => {
        return () => {
            performWrite(true);
        };
    }, [performWrite]);

    const removeStoredSnapshot = useCallback(() => {
        if (typeof window !== 'undefined') {
            try {
                window.localStorage.removeItem(key);
            } catch {
                // Storage diblokir: tawaran tetap ditutup di bawah.
            }
        }

        try {
            suppressedSerializedRef.current = JSON.stringify(dataRef.current);
        } catch {
            suppressedSerializedRef.current = null;
        }

        lastWrittenRef.current = null;
    }, [key]);

    const discard = useCallback(() => {
        removeStoredSnapshot();
        setLastSavedAt(null);
        setLastFlushResult(null);
        setRestored(false);
        setRestoredBase(null);
        setRestoredLockBase(null);
        setBackup(null);
    }, [removeStoredSnapshot]);

    const clear = useCallback(() => {
        removeStoredSnapshot();
        setLastSavedAt(null);
        setLastFlushResult(null);
        setRestored(false);
        setRestoredBase(null);
        setRestoredLockBase(null);
        setBackup(null);
    }, [removeStoredSnapshot]);

    // Kembalikan data cadangan dan tutup tawaran; isi penyimpanan dibiarkan
    // agar tetap ada bila pengguna keluar tanpa menyimpan. Dasar versi asal
    // dipertahankan agar autosave ulang tak menghapus jejak konflik.
    const restore = useCallback((): T | null => {
        if (!backup) {
            return null;
        }

        baseEpochRef.current = backup.baseVersion;
        baseLockRef.current = backup.baseLockVersion;
        // Isi form akan berubah menjadi isi backup; hasil flush lama tak
        // lagi menggambarkan isi terkini sampai flush berikutnya.
        setLastFlushResult(null);
        setRestored(true);
        setRestoredBase(backup.baseVersion);
        setRestoredLockBase(backup.baseLockVersion);
        setBackup(null);

        return backup.data;
    }, [backup]);

    // Rebase eksplisit: pengguna sadar server berubah dan memilih memakai
    // token server kini. Panggil BERSAMA setData token form agar konsisten.
    const rebase = useCallback((serverToken: number): void => {
        baseLockRef.current = serverToken;
        baseEpochRef.current = serverEpochRef.current;
        setRestoredBase(serverEpochRef.current);
        setRestoredLockBase(serverToken);
    }, []);

    // Konflik antar editor: token sumber kebenaran bila kedua sisi
    // diketahui (presisi walau update sedetik sama); selain itu fallback
    // perbandingan epoch — baik backup pending maupun sudah direstore.
    const serverEpoch = parseEpoch(serverUpdatedAt);
    const serverLock = serverLockVersion ?? null;

    function lockDiffers(base: number | null): boolean {
        return base !== null && serverLock !== null && serverLock !== base;
    }

    function epochNewer(base: number | null): boolean {
        return base !== null && serverEpoch !== null && serverEpoch > base;
    }

    function isConflict(
        baseLock: number | null,
        baseEpochValue: number | null,
    ): boolean {
        // Kedua token diketahui: token yang menentukan.
        if (baseLock !== null && serverLock !== null) {
            return lockDiffers(baseLock);
        }

        return epochNewer(baseEpochValue);
    }

    const backupConflict =
        backup !== null &&
        isConflict(backup.baseLockVersion, backup.baseVersion);
    const restoredConflict = isConflict(restoredLockBase, restoredBase);
    const hasConflict = backupConflict || restoredConflict;
    // Record baru tak punya pembanding sama sekali — dasar "tak dikenal"
    // hanya bermakna bila ada versi/token server untuk dibandingkan.
    const hasServerBase = serverEpoch !== null || serverLock !== null;

    /**
     * Dasar draft tak dikenal bila tak dapat divalidasi. Pada record
     * ber-locking, token null tak pernah sah walau timestamp cocok: snapshot
     * dari versi aplikasi sebelumnya punya baseVersion tetapi belum punya
     * baseLockVersion, dan detik yang sama tidak membuktikan token berlaku.
     * Tanpa locking, timestamp tetap satu-satunya pembanding.
     */
    function isUnknownBase(
        baseLock: number | null,
        baseEpochValue: number | null,
    ): boolean {
        return serverLock !== null
            ? baseLock === null
            : baseEpochValue === null;
    }

    const baseUnknown =
        backup !== null &&
        hasServerBase &&
        isUnknownBase(backup.baseLockVersion, backup.baseVersion);
    const restoredUnknownEffective =
        restored &&
        hasServerBase &&
        isUnknownBase(restoredLockBase, restoredBase);

    // Keadaan cadangan untuk isi form SAAT INI. Snapshot terverifikasi
    // untuk fingerprint lama hanya `stale` — ketikan sesudahnya belum
    // tercadangkan dan tak boleh diklaim aman oleh dialog/indikator.
    const currentFingerprint = fingerprintOf(data);
    let snapshotState: AutosaveSnapshotState = { status: 'none' };

    if (lastFlushResult !== null) {
        if (
            lastFlushResult.status === 'verified' ||
            lastFlushResult.status === 'already-current'
        ) {
            const withinTtl =
                currentTimestampMs() - lastFlushResult.savedAt <=
                AUTOSAVE_TTL_MS;

            snapshotState =
                currentFingerprint !== null &&
                lastFlushResult.fingerprint === currentFingerprint &&
                withinTtl
                    ? {
                          status: 'verified-current',
                          savedAt: lastFlushResult.savedAt,
                      }
                    : { status: 'stale', savedAt: lastFlushResult.savedAt };
        } else if (
            currentFingerprint !== null &&
            lastFlushResult.fingerprint === currentFingerprint
        ) {
            snapshotState =
                lastFlushResult.status === 'failed'
                    ? { status: 'failed', reason: lastFlushResult.reason }
                    : { status: 'skipped', reason: lastFlushResult.reason };
        }
    }

    return {
        /** Cadangan yang menunggu keputusan (null bila tak ada/kadaluarsa). */
        backup,
        /**
         * Waktu snapshot terverifikasi terakhir sesi ini, epoch ms (null
         * bila belum). Bisa lebih lama dari isi terkini — untuk klaim aman
         * pakai snapshotState, bukan field ini sendirian.
         */
        lastSavedAt,
        /** Hasil upaya flush/tulis terakhir (null bila belum pernah). */
        lastFlushResult,
        /** Keadaan cadangan relatif terhadap isi form saat ini. */
        snapshotState,
        /** True bila server berubah setelah versi dasar draft dibuat. */
        hasConflict,
        /** True bila dasar draft tak dapat divalidasi (token/versi hilang). */
        baseUnknown,
        /** True bila draft hasil restore punya dasar yang tak dapat divalidasi. */
        restoredUnknown: restoredUnknownEffective,
        restore,
        discard,
        /**
         * Rebase eksplisit ke token server — panggil bersama setData token
         * form. Konflik hilang; autosave ulang memakai token baru.
         */
        rebase,
        /**
         * Simpan paksa snapshot terkini dengan seluruh guard dan kembalikan
         * status aktualnya. Hanya verified/already-current (dengan
         * fingerprint yang masih cocok) yang berarti ketikan tercadangkan.
         */
        flush: writeSnapshot,
        /** Hapus cadangan — panggil saat simpan server sukses. */
        clear,
    };
}
