import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AUTOSAVE_SCHEMA_VERSION,
    AUTOSAVE_TTL_MS,
    buildAutosaveKey,
    buildLogoutKey,
    clearAutosaveForUser,
    useLocalAutosave,
} from './use-local-autosave';

const KEY = buildAutosaveKey(7, 'post', 12);

function seedBackup(key: string, payload: unknown): void {
    window.localStorage.setItem(key, JSON.stringify(payload));
}

beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:00:00Z'));
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    window.localStorage.clear();
});

describe('buildAutosaveKey', () => {
    it('memuat id pengguna dan versi skema agar draft terisolasi per akun', () => {
        expect(buildAutosaveKey(7, 'post', 12)).toContain('user:7');
        expect(buildAutosaveKey(7, 'post', 12)).toContain(
            `v${AUTOSAVE_SCHEMA_VERSION}`,
        );
        expect(buildAutosaveKey(7, 'post', 12)).not.toBe(
            buildAutosaveKey(9, 'post', 12),
        );
    });
});

describe('clearAutosaveForUser', () => {
    it('menghapus semua draft milik pengguna saat logout', () => {
        seedBackup(buildAutosaveKey(7, 'post', 12), { version: 1 });
        seedBackup(buildAutosaveKey(7, 'page', 'new'), { version: 1 });
        seedBackup(buildAutosaveKey(9, 'post', 12), { version: 1 });

        clearAutosaveForUser(7);

        expect(
            window.localStorage.getItem(buildAutosaveKey(7, 'post', 12)),
        ).toBeNull();
        expect(
            window.localStorage.getItem(buildAutosaveKey(7, 'page', 'new')),
        ).toBeNull();
        expect(
            window.localStorage.getItem(buildAutosaveKey(9, 'post', 12)),
        ).not.toBeNull();
    });

    it('menerbitkan sinyal logout sebelum membersihkan draft', () => {
        // Tab editor yang lolos pemeriksaan sinyal lama lalu menulis di sela
        // pembersihan hanya tertangkap bila sinyal sudah ada saat ia
        // memeriksa ulang setelah tulis — jadi sinyal wajib lebih dulu.
        const signalWhenDraftRemoved: (string | null)[] = [];
        const removeItem = Storage.prototype.removeItem;
        const spy = vi
            .spyOn(Storage.prototype, 'removeItem')
            .mockImplementation(function (this: Storage, name: string) {
                signalWhenDraftRemoved.push(
                    window.localStorage.getItem(buildLogoutKey(7)),
                );

                return removeItem.call(this, name);
            });
        seedBackup(KEY, { version: 1 });

        try {
            clearAutosaveForUser(7);

            expect(signalWhenDraftRemoved).toEqual([expect.any(String)]);
        } finally {
            spy.mockRestore();
        }
    });

    it('dua logout dalam milidetik yang sama menghasilkan sinyal berbeda', () => {
        // Tanpa crypto.randomUUID, jam beku (beforeEach), Math.random beku:
        // sinyal wajib tetap berbeda — "berubah" = tanda logout terjadi.
        vi.stubGlobal('crypto', {});
        vi.spyOn(Math, 'random').mockReturnValue(0.5);

        clearAutosaveForUser(7);
        const first = window.localStorage.getItem(buildLogoutKey(7));

        clearAutosaveForUser(7);
        const second = window.localStorage.getItem(buildLogoutKey(7));

        expect(first).not.toBeNull();
        expect(second).not.toBe(first);

        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('logout tetap membersihkan draft saat penerbitan marker gagal karena quota', () => {
        // Storage penuh oleh draft HTML: setItem marker melempar
        // QuotaExceededError, tetapi removeItem tetap berfungsi.
        const KEY_9 = buildAutosaveKey(9, 'post', 12);
        const snapshot = {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'ketikan lama' },
        };
        seedBackup(KEY, snapshot);
        seedBackup(KEY_9, snapshot);

        const markerKey = buildLogoutKey(7);
        const setItem = Storage.prototype.setItem;
        let markerAttempts = 0;
        Storage.prototype.setItem = function (
            this: Storage,
            name: string,
            value: string,
        ) {
            if (name === markerKey) {
                markerAttempts += 1;

                // Gagal di awal (quota penuh), berhasil setelah pembersihan
                // membebaskan ruang.
                if (markerAttempts === 1) {
                    throw new DOMException(
                        'Quota exceeded',
                        'QuotaExceededError',
                    );
                }
            }

            return setItem.call(this, name, value);
        };

        try {
            expect(() => clearAutosaveForUser(7)).not.toThrow();

            // Marker dicoba lagi setelah purge, lalu pembersihan diulang
            // untuk menutup celah tulisan yang mendarat di sela kegagalan
            // dan penerbitan ulang.
            expect(markerAttempts).toBe(2);
            expect(window.localStorage.getItem(markerKey)).not.toBeNull();

            // Draft akun 7 habis, akun 9 utuh.
            expect(window.localStorage.getItem(KEY)).toBeNull();
            expect(window.localStorage.getItem(KEY_9)).not.toBeNull();

            // Login baru akun 7 tak ditawari snapshot lama.
            const { result } = renderHook(() =>
                useLocalAutosave(
                    { judul: 'server' },
                    {
                        key: KEY,
                        serverUpdatedAt: '2026-12-12T09:00:00Z',
                        enabled: false,
                    },
                ),
            );
            expect(result.current.backup).toBeNull();
        } finally {
            Storage.prototype.setItem = setItem;
        }
    });
});

describe('useLocalAutosave', () => {
    it('menawarkan cadangan yang lebih baru dari data server', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup?.data).toEqual({ judul: 'draft' });
    });

    it('membandingkan epoch numerik walau server memakai offset +07:00', () => {
        // Cadangan 10:00 UTC; server 16:59 +07:00 (= 09:59 UTC) — cadangan
        // lebih baru 1 menit. Perbandingan string ISO akan salah menilai.
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T10:00:00Z'),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T16:59:00+07:00',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup?.data).toEqual({ judul: 'draft' });
    });

    it('mengabaikan cadangan yang lebih lama dari data server', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T08:00:00Z'),
            data: { judul: 'basi' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).toBeNull();
    });

    it('mengabaikan cadangan yang melewati TTL', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now() - AUTOSAVE_TTL_MS - 1000,
            data: { judul: 'kedaluwarsa' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                { key: KEY, serverUpdatedAt: null, enabled: false },
            ),
        );

        expect(result.current.backup).toBeNull();
    });

    it('mengabaikan snapshot skema lama dan data korup', () => {
        // Skema lama: savedAt string ISO tanpa version.
        seedBackup(KEY, {
            savedAt: '2026-12-12T09:59:00Z',
            data: { judul: 'lama' },
        });

        const { result, rerender } = renderHook(
            ({ storageKey }: { storageKey: string }) =>
                useLocalAutosave(
                    { judul: 'server' },
                    { key: storageKey, serverUpdatedAt: null, enabled: false },
                ),
            { initialProps: { storageKey: KEY } },
        );

        expect(result.current.backup).toBeNull();

        const corruptKey = buildAutosaveKey(7, 'post', 13);
        window.localStorage.setItem(corruptKey, '{bukan-json');
        rerender({ storageKey: corruptKey });

        expect(result.current.backup).toBeNull();
    });

    it('menulis snapshot epoch numerik berversi saat form kotor', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'baru' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { version: number; savedAt: number; data: unknown };

        expect(stored.version).toBe(AUTOSAVE_SCHEMA_VERSION);
        expect(typeof stored.savedAt).toBe('number');
        expect(stored.data).toEqual({ judul: 'baru' });
        expect(typeof result.current.lastSavedAt).toBe('number');
    });

    it('membaca ulang cadangan saat key berganti record', () => {
        const keyA = buildAutosaveKey(7, 'post', 12);
        const keyB = buildAutosaveKey(7, 'post', 13);
        seedBackup(keyB, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'record-b' },
        });

        const { result, rerender } = renderHook(
            ({ storageKey }: { storageKey: string }) =>
                useLocalAutosave(
                    { judul: 'server' },
                    { key: storageKey, serverUpdatedAt: null, enabled: false },
                ),
            { initialProps: { storageKey: keyA } },
        );

        expect(result.current.backup).toBeNull();

        rerender({ storageKey: keyB });

        expect(result.current.backup?.data).toEqual({ judul: 'record-b' });
    });

    it.each([
        ['null', 'null'],
        ['array', '[]'],
        ['string', '"teks"'],
        ['angka', '42'],
        ['objek tanpa version', '{"savedAt": 123, "data": {}}'],
    ])('mengabaikan JSON valid tapi bukan snapshot: %s', (_, raw) => {
        window.localStorage.setItem(KEY, raw);

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                { key: KEY, serverUpdatedAt: null, enabled: false },
            ),
        );

        expect(result.current.backup).toBeNull();
    });

    it('mencoba lagi setelah gagal tulis dengan data yang sama', () => {
        // Gagal sekali, lalu kembali ke implementasi asli.
        vi.spyOn(
            window.localStorage.__proto__,
            'setItem',
        ).mockImplementationOnce(() => {
            throw new Error('kuota penuh');
        });

        renderHook(() =>
            useLocalAutosave(
                { judul: 'baru' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        act(() => {
            vi.advanceTimersByTime(30000);
        });
        expect(window.localStorage.getItem(KEY)).toBeNull();

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { data: unknown };

        expect(stored.data).toEqual({ judul: 'baru' });
    });

    it('tidak menimpa backup pending saat interval berjalan', () => {
        const lama = {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft lama' },
        };
        seedBackup(KEY, lama);

        renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan baru' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        act(() => {
            vi.advanceTimersByTime(60000);
        });

        expect(JSON.parse(window.localStorage.getItem(KEY) ?? 'null')).toEqual(
            lama,
        );
    });

    it('tidak menimpa backup pending saat tab disembunyikan', () => {
        const lama = {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft lama' },
        };
        seedBackup(KEY, lama);

        renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan baru' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        act(() => {
            Object.defineProperty(document, 'visibilityState', {
                configurable: true,
                get: () => 'hidden',
            });
            document.dispatchEvent(new Event('visibilitychange'));
        });

        expect(JSON.parse(window.localStorage.getItem(KEY) ?? 'null')).toEqual(
            lama,
        );
    });

    it('menghapus snapshot kedaluwarsa dari storage', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now() - AUTOSAVE_TTL_MS - 1000,
            data: { judul: 'kedaluwarsa' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                { key: KEY, serverUpdatedAt: null, enabled: false },
            ),
        );

        expect(result.current.backup).toBeNull();
        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('logout menulis sinyal khusus per akun', () => {
        clearAutosaveForUser(7);

        expect(window.localStorage.getItem(buildLogoutKey(7))).not.toBeNull();
    });

    it('berhenti menulis saat sinyal logout akun sendiri diterima tanpa snapshot', () => {
        const { rerender } = renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            { initialProps: { data: { judul: 'awal' } } },
        );

        // Sinyal logout tab lain sebelum key ini pernah tertulis.
        act(() => {
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: buildLogoutKey(7),
                    oldValue: null,
                    newValue: String(Date.now()),
                }),
            );
        });

        rerender({ data: { judul: 'ketikan sesudah logout' } });

        act(() => {
            vi.advanceTimersByTime(60000);
        });

        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('tidak menulis draft walau sinyal logout tiba terlambat (tab tertidur)', () => {
        renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            {
                initialProps: {
                    data: { judul: 'ketikan sebelum tab tertidur' },
                },
            },
        );

        // Tab ini tertidur; tab lain logout. Event storage belum sempat sampai
        // ke tab yang tertidur, sementara timer yang tertunggak sudah jatuh tempo.
        clearAutosaveForUser(7);

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('sinyal logout dari sesi sebelumnya tidak menghentikan autosave', () => {
        // Sisa logout di sesi sebelumnya masih ada saat sesi baru dimulai.
        window.localStorage.setItem(buildLogoutKey(7), '1000');

        renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            { initialProps: { data: { judul: 'sesi baru' } } },
        );

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        expect(window.localStorage.getItem(KEY)).not.toBeNull();
    });

    /**
     * Selingkan "logout di tab lain" di sekitar masuknya snapshot tab ini —
     * tab ini sudah lolos pemeriksaan sinyal logout.
     *
     * 'sebelum': logout (sinyal + pembersihan) lebih dulu, lalu tulisan tab
     * ini mendarat — sesudah pembersihan. 'sesudah': tulisan tab ini masuk,
     * lalu logout, lalu afterLogout (tab lain menulis), baru tab ini sempat
     * memeriksa ulang. restore() wajib dipanggil agar spy tak bocor ke tes lain.
     */
    function interleaveLogoutOnWrite(
        timing: 'sebelum' | 'sesudah',
        afterLogout?: () => void,
    ): {
        loggedOut: () => boolean;
        restore: () => void;
    } {
        const setItem = Storage.prototype.setItem;
        let loggedOut = false;
        const logoutTabLain = () => {
            clearAutosaveForUser(7);
            afterLogout?.();
        };

        Storage.prototype.setItem = function (
            this: Storage,
            name: string,
            value: string,
        ) {
            // Hanya tulisan pertama tab ini; tulisan sesi baru lewat apa adanya.
            if (name !== KEY || loggedOut) {
                return setItem.call(this, name, value);
            }

            loggedOut = true;

            if (timing === 'sesudah') {
                setItem.call(this, name, value);
                logoutTabLain();

                return;
            }

            logoutTabLain();

            return setItem.call(this, name, value);
        };

        return {
            loggedOut: () => loggedOut,
            restore: () => {
                Storage.prototype.setItem = setItem;
            },
        };
    }

    it('logout di sela pemeriksaan dan penulisan menghapus snapshot yang baru tertulis', () => {
        // Tanpa pemeriksaan ulang setelah tulis, snapshot ini tak pernah
        // dibersihkan: sinyal logout sudah terbit, pembersihan sudah lewat.
        const { loggedOut, restore } = interleaveLogoutOnWrite('sebelum');

        try {
            const first = renderHook(() =>
                useLocalAutosave(
                    { judul: 'ketikan sesi lama' },
                    { key: KEY, serverUpdatedAt: null, enabled: true },
                ),
            );

            act(() => {
                vi.advanceTimersByTime(30000);
            });

            expect(loggedOut()).toBe(true);
            expect(window.localStorage.getItem(KEY)).toBeNull();

            // Penulisan berikutnya juga berhenti — sesi ini sudah berakhir.
            act(() => {
                vi.advanceTimersByTime(30000);
            });
            expect(window.localStorage.getItem(KEY)).toBeNull();

            // Login baru di browser yang sama tak ditawari snapshot sesi lama.
            first.unmount();
            const second = renderHook(() =>
                useLocalAutosave(
                    { judul: 'server' },
                    { key: KEY, serverUpdatedAt: null, enabled: false },
                ),
            );

            expect(second.result.current.backup).toBeNull();
        } finally {
            restore();
        }
    });

    it('pemeriksaan ulang tak menghapus snapshot milik sesi baru', () => {
        // Tulisan tab lama masuk, lalu logout, lalu tab sesi baru menulis
        // snapshot-nya — semuanya sebelum tab lama sempat memeriksa ulang.
        const snapshotSesiBaru = JSON.stringify({
            version: AUTOSAVE_SCHEMA_VERSION,
            savedAt: Date.now(),
            data: { judul: 'ketikan sesi baru' },
        });
        const { loggedOut, restore } = interleaveLogoutOnWrite(
            'sesudah',
            () => {
                window.localStorage.setItem(KEY, snapshotSesiBaru);
            },
        );

        try {
            renderHook(() =>
                useLocalAutosave(
                    { judul: 'ketikan sesi lama' },
                    { key: KEY, serverUpdatedAt: null, enabled: true },
                ),
            );

            act(() => {
                vi.advanceTimersByTime(30000);
            });

            expect(loggedOut()).toBe(true);
            expect(window.localStorage.getItem(KEY)).toBe(snapshotSesiBaru);
        } finally {
            restore();
        }
    });

    it('tetap menulis saat draft dihapus tab lain (simpan/buang biasa)', () => {
        const { rerender } = renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            { initialProps: { data: { judul: 'awal' } } },
        );

        act(() => {
            vi.advanceTimersByTime(30000);
        });
        expect(window.localStorage.getItem(KEY)).not.toBeNull();

        // Tab lain simpan/buang: hapus key draft TANPA sinyal logout.
        act(() => {
            window.localStorage.removeItem(KEY);
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: KEY,
                    oldValue: '{}',
                    newValue: null,
                }),
            );
        });

        rerender({ data: { judul: 'lanjut mengetik' } });

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { data: unknown };
        expect(stored.data).toEqual({ judul: 'lanjut mengetik' });
    });

    it('mengabaikan sinyal logout milik akun lain', () => {
        const { rerender } = renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            { initialProps: { data: { judul: 'awal' } } },
        );

        act(() => {
            window.dispatchEvent(
                new StorageEvent('storage', {
                    key: buildLogoutKey(9),
                    oldValue: null,
                    newValue: String(Date.now()),
                }),
            );
        });

        rerender({ data: { judul: 'lanjut mengetik' } });

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        expect(window.localStorage.getItem(KEY)).not.toBeNull();
    });

    it('menulis baseVersion dari updated_at server', () => {
        renderHook(() =>
            useLocalAutosave(
                { judul: 'baru' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: true,
                },
            ),
        );

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseVersion: number };

        expect(stored.baseVersion).toBe(Date.parse('2026-12-12T09:00:00Z'));
    });

    it('menandai konflik bila server lebih baru dari baseVersion', () => {
        // A membuka versi 09:00; B menyimpan 09:30; snapshot A 09:45.
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:45:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup?.data).toEqual({ judul: 'draft A' });
        expect(result.current.hasConflict).toBe(true);
    });

    it('tanpa konflik bila snapshot sedasar versi server kini', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:45:00Z'),
            baseVersion: Date.parse('2026-12-12T09:30:00Z'),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.hasConflict).toBe(false);
    });

    it('tetap menawarkan draft ber-baseVersion walau tersimpan sebelum update server', () => {
        // A buka 09:00, autosave 09:15; B simpan 09:30; A kembali 09:45.
        // Draft A belum pernah ke server — wajib ditawarkan + konflik.
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:15:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup?.data).toEqual({ judul: 'draft A' });
        expect(result.current.hasConflict).toBe(true);
    });

    it('tetap memakai fallback savedAt untuk snapshot tanpa baseVersion', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T08:00:00Z'),
            data: { judul: 'basi' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).toBeNull();
    });

    it('tanpa konflik untuk snapshot lama tanpa baseVersion', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).not.toBeNull();
        expect(result.current.hasConflict).toBe(false);
    });

    it('konflik bertahan setelah restore, autosave ulang, dan reload', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:15:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft A' },
        });

        const first = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: true,
                },
            ),
        );

        expect(first.result.current.hasConflict).toBe(true);

        let restored: { judul: string } | null = null;

        act(() => {
            restored = first.result.current.restore();
        });
        expect(restored).toEqual({ judul: 'draft A' });

        // Konflik tetap tampil sampai simpan/buang eksplisit.
        expect(first.result.current.hasConflict).toBe(true);

        // Autosave ulang memakai baseVersion asal, bukan versi server kini.
        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const rewritten = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseVersion: number };
        expect(rewritten.baseVersion).toBe(Date.parse('2026-12-12T09:00:00Z'));

        // Reload: konflik tetap terdeteksi.
        first.unmount();
        const second = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: false,
                },
            ),
        );

        expect(second.result.current.backup).not.toBeNull();
        expect(second.result.current.hasConflict).toBe(true);
    });

    it('konflik hilang setelah draft dibuang', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:15:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.hasConflict).toBe(true);

        act(() => {
            result.current.restore();
        });
        expect(result.current.hasConflict).toBe(true);

        act(() => {
            result.current.discard();
        });
        expect(result.current.hasConflict).toBe(false);
    });

    it('menandai dasar tak dikenal untuk snapshot lama di record tersimpan', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).not.toBeNull();
        expect(result.current.baseUnknown).toBe(true);
        expect(result.current.hasConflict).toBe(false);
    });

    it('dasar tidak ditandai untuk record baru tanpa versi server', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'baru' },
                { key: KEY, serverUpdatedAt: null, enabled: false },
            ),
        );

        expect(result.current.baseUnknown).toBe(false);
    });

    it('discard tetap menutup tawaran walau storage diblokir', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                { key: KEY, serverUpdatedAt: null, enabled: false },
            ),
        );

        expect(result.current.backup).not.toBeNull();

        vi.spyOn(
            window.localStorage.__proto__,
            'removeItem',
        ).mockImplementation(() => {
            throw new Error('diblokir');
        });

        expect(() => {
            act(() => {
                result.current.discard();
            });
        }).not.toThrow();
        expect(result.current.backup).toBeNull();
    });

    it('menulis baseLockVersion dari token server saat autosave', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'draft' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 3,
                    enabled: true,
                },
            ),
        );

        expect(result.current.backup).toBeNull();

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const written = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseLockVersion: number | null };
        expect(written.baseLockVersion).toBe(3);
    });

    it('membaca baseLockVersion 0 sebagai token valid, bukan tak dikenal', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 0,
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup?.baseLockVersion).toBe(0);
        expect(result.current.baseUnknown).toBe(false);
        expect(result.current.hasConflict).toBe(false);
    });

    it('menolak snapshot dengan baseLockVersion tak valid', () => {
        // NaN tak mungkin ada di JSON (stringify → null = tak dikenal).
        for (const bad of ['1', -1, 1.5]) {
            window.localStorage.clear();
            seedBackup(KEY, {
                version: 1,
                savedAt: Date.now(),
                baseLockVersion: bad,
                data: { judul: 'draft' },
            });

            const { result, unmount } = renderHook(() =>
                useLocalAutosave(
                    { judul: 'server' },
                    {
                        key: KEY,
                        serverUpdatedAt: '2026-12-12T09:00:00Z',
                        serverLockVersion: 1,
                        enabled: false,
                    },
                ),
            );

            expect(result.current.backup).toBeNull();
            unmount();
        }
    });

    it('menandai konflik token walau timestamp server sama (detik sama)', () => {
        // B menyimpan dalam detik yang sama: updated_at identik, token naik.
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 1,
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).not.toBeNull();
        expect(result.current.hasConflict).toBe(true);
    });

    it('tanpa konflik bila token sama walau timestamp berbeda', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 2,
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    serverLockVersion: 2,
                    enabled: false,
                },
            ),
        );

        // Token sumber kebenaran: timestamp beda tanpa kenaikan token
        // (mis. mutasi luar yang tak menyentuh lock) bukan konflik tulis.
        expect(result.current.hasConflict).toBe(false);
    });

    it('konflik token bertahan setelah restore dan autosave ulang', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:15:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 1,
                    enabled: true,
                },
            ),
        );

        expect(result.current.hasConflict).toBe(true);

        act(() => {
            result.current.restore();
        });
        expect(result.current.hasConflict).toBe(true);

        // Autosave ulang mempertahankan token dasar asal.
        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const rewritten = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseLockVersion: number | null };
        expect(rewritten.baseLockVersion).toBe(0);
        expect(result.current.hasConflict).toBe(true);
    });

    it('rebase eksplisit menghilangkan konflik dan memakai token baru', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.parse('2026-12-12T09:15:00Z'),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft A' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server B' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 1,
                    enabled: true,
                },
            ),
        );

        act(() => {
            result.current.restore();
        });
        expect(result.current.hasConflict).toBe(true);

        act(() => {
            result.current.rebase(1);
        });
        expect(result.current.hasConflict).toBe(false);

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const rewritten = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseLockVersion: number | null };
        expect(rewritten.baseLockVersion).toBe(1);
    });

    it('snapshot lama tanpa token dibaca dengan dasar tak dikenal', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft lama' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 4,
                    enabled: false,
                },
            ),
        );

        expect(result.current.backup).not.toBeNull();
        expect(result.current.backup?.baseLockVersion).toBeNull();
        expect(result.current.baseUnknown).toBe(true);
    });

    it('menandai tak dikenal setelah restore snapshot tanpa token', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft lama' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 4,
                    enabled: false,
                },
            ),
        );

        act(() => {
            result.current.restore();
        });

        expect(result.current.restoredUnknown).toBe(true);
        expect(result.current.hasConflict).toBe(false);
    });

    it('tidak memajukan token dasar saat props server berubah tanpa rekonsiliasi form', () => {
        // A membuka token 0, B menyimpan (token 1), submit A ditolak dan
        // Inertia redirect back: props server baru, isi form masih token 0.
        const { rerender } = renderHook(
            ({
                data,
                serverUpdatedAt,
                serverLockVersion,
            }: {
                data: { judul: string; lock_version: number };
                serverUpdatedAt: string;
                serverLockVersion: number | null;
            }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt,
                    serverLockVersion,
                    enabled: true,
                }),
            {
                initialProps: {
                    data: { judul: 'draft A', lock_version: 0 },
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 0,
                },
            },
        );

        rerender({
            data: { judul: 'draft A revisi', lock_version: 0 },
            serverUpdatedAt: '2026-12-12T09:05:00Z',
            serverLockVersion: 1,
        });

        act(() => {
            vi.advanceTimersByTime(30000);
        });

        const written = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseLockVersion: number | null; baseVersion: number | null };

        // Metadata harus mengikuti token yang mendasari ISI form, bukan
        // token sesi terbaru — restore setelah reload tetap ditolak backend.
        expect(written.baseLockVersion).toBe(0);
        expect(written.baseVersion).toBe(Date.parse('2026-12-12T09:00:00Z'));
    });

    it('mempertahankan status konflik restore saat props server berubah', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft A' },
        });

        const { result, rerender } = renderHook(
            ({
                serverUpdatedAt,
                serverLockVersion,
            }: {
                serverUpdatedAt: string;
                serverLockVersion: number | null;
            }) =>
                useLocalAutosave(
                    { judul: 'draft A' },
                    {
                        key: KEY,
                        serverUpdatedAt,
                        serverLockVersion,
                        enabled: true,
                    },
                ),
            {
                initialProps: {
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 0,
                },
            },
        );

        act(() => {
            result.current.restore();
        });

        expect(result.current.hasConflict).toBe(false);

        rerender({
            serverUpdatedAt: '2026-12-12T09:05:00Z',
            serverLockVersion: 1,
        });

        // Konflik dinilai ulang terhadap dasar draft, bukan direset diam-diam.
        expect(result.current.hasConflict).toBe(true);
        expect(result.current.restoredUnknown).toBe(false);
    });

    it('snapshot lama ber-timestamp tanpa token dianggap tak dikenal walau detik sama', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            // baseLockVersion sengaja hilang: format sebelum locking ada.
            data: { judul: 'draft lama' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 0,
                    enabled: false,
                },
            ),
        );

        // Timestamp cocok, tetapi token null tak pernah bisa divalidasi.
        expect(result.current.hasConflict).toBe(false);
        expect(result.current.baseUnknown).toBe(true);

        act(() => {
            result.current.restore();
        });

        expect(result.current.restoredUnknown).toBe(true);
    });

    it('snapshot lama ber-timestamp tanpa token tetap tak dikenal saat timestamp berbeda', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft lama' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:30:00Z',
                    serverLockVersion: 2,
                    enabled: false,
                },
            ),
        );

        expect(result.current.hasConflict).toBe(true);
        expect(result.current.baseUnknown).toBe(true);

        act(() => {
            result.current.restore();
        });

        expect(result.current.restoredUnknown).toBe(true);
    });

    it('record tanpa locking tetap menilai dasar dari timestamp saja', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            data: { judul: 'draft' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: null,
                    enabled: false,
                },
            ),
        );

        expect(result.current.baseUnknown).toBe(false);
        expect(result.current.hasConflict).toBe(false);
    });

    it('flush menyimpan ketikan terakhir sebelum interval 30 detik dengan provenance lock_version', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan kurang dari 30 detik' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 3,
                    enabled: true,
                },
            ),
        );

        expect(window.localStorage.getItem(KEY)).toBeNull();

        act(() => {
            result.current.flush();
        });

        const snapshot = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as {
            data: { judul: string };
            baseLockVersion: number | null;
        } | null;

        expect(snapshot).not.toBeNull();
        expect(snapshot?.data).toEqual({
            judul: 'ketikan kurang dari 30 detik',
        });
        expect(snapshot?.baseLockVersion).toBe(3);
    });

    it('unmount saat navigasi internal sebelum 30 detik otomatis mengamankan ketikan terakhir', () => {
        const { unmount } = renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan terakhir sebelum klik sidebar' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 2,
                    enabled: true,
                },
            ),
        );

        expect(window.localStorage.getItem(KEY)).toBeNull();

        unmount();

        const snapshot = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as {
            data: { judul: string };
            baseLockVersion: number | null;
        } | null;

        expect(snapshot).not.toBeNull();
        expect(snapshot?.data).toEqual({
            judul: 'ketikan terakhir sebelum klik sidebar',
        });
        expect(snapshot?.baseLockVersion).toBe(2);
    });

    it('clear setelah simpan sukses mencegah flush atau unmount menghidupkan kembali draft', () => {
        const { result, unmount } = renderHook(() =>
            useLocalAutosave(
                { judul: 'baru disimpan ke server' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 1,
                    enabled: true,
                },
            ),
        );

        act(() => {
            result.current.flush();
        });
        expect(window.localStorage.getItem(KEY)).not.toBeNull();

        // Simpan ke server sukses → onSuccess memanggil clear() sebelum redirect/unmount.
        act(() => {
            result.current.clear();
        });
        expect(window.localStorage.getItem(KEY)).toBeNull();

        act(() => {
            result.current.flush();
        });
        unmount();

        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('discard mencegah reload/unmount menulis ulang draft yang dibuang, tetapi ketikan baru tetap disimpan', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            baseVersion: Date.parse('2026-12-12T09:00:00Z'),
            baseLockVersion: 0,
            data: { judul: 'draft konflik lama' },
        });

        const { result, rerender, unmount } = renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 1,
                    enabled: true,
                }),
            {
                initialProps: { data: { judul: 'draft konflik lama' } },
            },
        );

        act(() => {
            result.current.restore();
        });

        // Pengguna menekan "Muat versi server (buang draft saya)" → discard lalu reload.
        act(() => {
            result.current.discard();
        });
        expect(window.localStorage.getItem(KEY)).toBeNull();

        // Event pagehide/beforeunload saat reload tidak boleh menghidupkan draft yang dibuang.
        window.dispatchEvent(new Event('pagehide'));
        act(() => {
            result.current.flush();
        });
        expect(window.localStorage.getItem(KEY)).toBeNull();

        // Namun jika pengguna tidak reload dan mengetik isi baru, autosave kembali bekerja.
        rerender({ data: { judul: 'ketikan baru setelah buang' } });
        act(() => {
            result.current.flush();
        });

        const snapshot = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { data: { judul: string } } | null;
        expect(snapshot?.data).toEqual({ judul: 'ketikan baru setelah buang' });

        // Buang lagi lalu unmount → tetap bersih.
        act(() => {
            result.current.discard();
        });
        unmount();
        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('flush dan unmount tidak menghidupkan draft setelah logout akun', () => {
        const { result, unmount } = renderHook(() =>
            useLocalAutosave(
                { judul: 'draft sebelum logout' },
                {
                    key: KEY,
                    serverUpdatedAt: null,
                    serverLockVersion: 0,
                    enabled: true,
                },
            ),
        );

        clearAutosaveForUser(7);

        act(() => {
            result.current.flush();
        });
        unmount();

        expect(window.localStorage.getItem(KEY)).toBeNull();
    });
});

describe('status flush autosave (klaim aman hanya untuk snapshot terverifikasi)', () => {
    function flushNow(hook: { current: { flush: () => unknown } }) {
        let outcome: unknown;

        act(() => {
            outcome = hook.current.flush();
        });

        return outcome as
            | { status: 'verified' | 'already-current'; savedAt: number }
            | { status: 'skipped' | 'failed'; reason: string };
    }

    it('setItem gagal: flush failed, snapshotState failed, tidak ada klaim tersimpan; retry bisa verified', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
            throw new DOMException('Quota exceeded', 'QuotaExceededError');
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan penting' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result)).toEqual(
            expect.objectContaining({
                status: 'failed',
                reason: 'storage-error',
            }),
        );
        expect(result.current.snapshotState).toEqual({
            status: 'failed',
            reason: 'storage-error',
        });
        expect(result.current.lastSavedAt).toBeNull();
        expect(window.localStorage.getItem(KEY)).toBeNull();

        // Storage pulih: flush berikutnya menulis dan terverifikasi.
        expect(flushNow(result).status).toBe('verified');
        expect(result.current.snapshotState.status).toBe('verified-current');
    });

    it('snapshot lama lalu ketikan baru: status stale, bukan aman untuk konten baru', () => {
        const { result, rerender } = renderHook(
            ({ data }: { data: { judul: string } }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled: true,
                }),
            { initialProps: { data: { judul: 'versi lama' } } },
        );

        expect(flushNow(result).status).toBe('verified');
        expect(result.current.snapshotState.status).toBe('verified-current');

        // Pengguna mengetik lagi sebelum interval berikutnya.
        rerender({ data: { judul: 'versi lama + ketikan baru' } });

        expect(result.current.lastSavedAt).not.toBeNull();
        expect(result.current.snapshotState.status).toBe('stale');
        expect(result.current.snapshotState.status).not.toBe(
            'verified-current',
        );

        // Flush mengamankan ketikan baru dan status kembali aman.
        expect(flushNow(result).status).toBe('verified');
        expect(result.current.snapshotState.status).toBe('verified-current');
        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { data: { judul: string } };
        expect(stored.data.judul).toBe('versi lama + ketikan baru');
    });

    it('backup pending: flush skipped, backup tidak ditimpa, status tidak aman', () => {
        const lama = {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'draft lama belum diputuskan' },
        };
        seedBackup(KEY, lama);

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'ketikan saat ini berbeda' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result)).toEqual(
            expect.objectContaining({
                status: 'skipped',
                reason: 'backup-pending',
            }),
        );
        expect(result.current.snapshotState).toEqual({
            status: 'skipped',
            reason: 'backup-pending',
        });
        expect(JSON.parse(window.localStorage.getItem(KEY) ?? 'null')).toEqual(
            lama,
        );
    });

    it('backup pending dengan isi persis sama dengan form: already-current terverifikasi', () => {
        seedBackup(KEY, {
            version: 1,
            savedAt: Date.now(),
            data: { judul: 'isi yang sama' },
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'isi yang sama' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result).status).toBe('already-current');
        expect(result.current.snapshotState.status).toBe('verified-current');
    });

    it('logout: flush skipped logged-out dan status tidak mengklaim aman', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'draft sebelum logout' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result).status).toBe('verified');

        clearAutosaveForUser(7);

        expect(flushNow(result)).toEqual(
            expect.objectContaining({
                status: 'skipped',
                reason: 'logged-out',
            }),
        );
        expect(result.current.snapshotState).toEqual({
            status: 'skipped',
            reason: 'logged-out',
        });
        expect(window.localStorage.getItem(KEY)).toBeNull();
    });

    it('disabled saat submit berjalan: isi sama already-current, ketikan baru skipped', () => {
        const { result, rerender } = renderHook(
            ({
                data,
                enabled,
            }: {
                data: { judul: string };
                enabled: boolean;
            }) =>
                useLocalAutosave(data, {
                    key: KEY,
                    serverUpdatedAt: null,
                    enabled,
                }),
            {
                initialProps: {
                    data: { judul: 'sebelum submit' },
                    enabled: true,
                },
            },
        );

        expect(flushNow(result).status).toBe('verified');

        // Submit mulai (enabled=false), isi belum berubah: snapshot
        // terverifikasi persis memuat isi terkini.
        rerender({ data: { judul: 'sebelum submit' }, enabled: false });
        expect(flushNow(result).status).toBe('already-current');
        expect(result.current.snapshotState.status).toBe('verified-current');

        // Pengguna mengedit selama submit berjalan: isi baru TIDAK
        // tercadangkan dan tidak boleh diklaim aman.
        rerender({ data: { judul: 'edit saat submit' }, enabled: false });
        expect(flushNow(result)).toEqual(
            expect.objectContaining({
                status: 'skipped',
                reason: 'disabled',
            }),
        );
        expect(result.current.snapshotState).toEqual({
            status: 'skipped',
            reason: 'disabled',
        });
        const stored = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { data: { judul: string } };
        expect(stored.data.judul).toBe('sebelum submit');
    });

    it('snapshot terhapus tab lain: flush menulis ulang, bukan already-current palsu', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'isi tetap' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result).status).toBe('verified');
        expect(flushNow(result).status).toBe('already-current');

        window.localStorage.removeItem(KEY);

        expect(flushNow(result).status).toBe('verified');
        expect(window.localStorage.getItem(KEY)).not.toBeNull();
    });

    it('tulisan tertimpa di sela verifikasi: flush failed verification-failed', () => {
        const setItem = Storage.prototype.setItem;
        vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(function (
            this: Storage,
            name: string,
        ) {
            // Tab lain menimpa dengan snapshot berbeda tepat setelah tulis.
            return setItem.call(
                this,
                name,
                JSON.stringify({
                    version: 1,
                    savedAt: Date.now(),
                    data: { judul: 'tulisan tab lain' },
                }),
            );
        });

        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'tulisan saya' },
                { key: KEY, serverUpdatedAt: null, enabled: true },
            ),
        );

        expect(flushNow(result)).toEqual(
            expect.objectContaining({
                status: 'failed',
                reason: 'verification-failed',
            }),
        );
        expect(result.current.snapshotState.status).toBe('failed');
        expect(result.current.lastSavedAt).toBeNull();
    });

    it('snapshot identik yang melewati TTL 7 hari tidak diklaim already-current, di-refresh saat masih dirty, dan tetap pulih setelah reload', () => {
        vi.useFakeTimers();
        const t0 = Date.parse('2026-12-12T10:00:00Z');
        vi.setSystemTime(t0);

        try {
            const { result, rerender, unmount } = renderHook(
                ({ enabled }: { enabled: boolean }) =>
                    useLocalAutosave(
                        { judul: 'draft tahan melintasi 7 hari' },
                        {
                            key: KEY,
                            serverUpdatedAt: '2026-12-12T09:00:00Z',
                            serverLockVersion: 4,
                            enabled,
                        },
                    ),
                { initialProps: { enabled: true } },
            );

            expect(flushNow(result)).toEqual(
                expect.objectContaining({
                    status: 'verified',
                    savedAt: t0,
                }),
            );
            expect(result.current.snapshotState.status).toBe(
                'verified-current',
            );

            // Perangkat tidur >7 hari tanpa ketikan baru.
            const afterTtl = t0 + 7 * 24 * 60 * 60 * 1000 + 60_000;
            vi.setSystemTime(afterTtl);
            rerender({ enabled: true });

            // Snapshot lama yang sudah kedaluwarsa tidak boleh diklaim verified-current.
            expect(result.current.snapshotState.status).toBe('stale');

            // Flush pada form yang masih dirty wajib me-refresh savedAt di storage, bukan already-current basi.
            expect(flushNow(result)).toEqual(
                expect.objectContaining({
                    status: 'verified',
                    savedAt: afterTtl,
                }),
            );
            expect(result.current.snapshotState).toEqual({
                status: 'verified-current',
                savedAt: afterTtl,
            });

            unmount();

            // Reload halaman pada afterTtl: cadangan wajib pulih utuh, tidak dibuang readBackup().
            const reloaded = renderHook(() =>
                useLocalAutosave(
                    { judul: 'versi server' },
                    {
                        key: KEY,
                        serverUpdatedAt: '2026-12-12T09:00:00Z',
                        serverLockVersion: 4,
                        enabled: false,
                    },
                ),
            );

            expect(reloaded.result.current.backup).not.toBeNull();
            expect(reloaded.result.current.backup?.data).toEqual({
                judul: 'draft tahan melintasi 7 hari',
            });
            expect(reloaded.result.current.backup?.baseLockVersion).toBe(4);
        } finally {
            vi.useRealTimers();
        }
    });

    it('saat disabled setelah snapshot melewati TTL, flush tidak mengklaim already-current palsu', () => {
        vi.useFakeTimers();
        const t0 = Date.parse('2026-12-12T10:00:00Z');
        vi.setSystemTime(t0);

        try {
            const { result, rerender } = renderHook(
                ({ enabled }: { enabled: boolean }) =>
                    useLocalAutosave(
                        { judul: 'isi sama tapi kadaluarsa' },
                        { key: KEY, serverUpdatedAt: null, enabled },
                    ),
                { initialProps: { enabled: true } },
            );

            expect(flushNow(result).status).toBe('verified');

            const afterTtl = t0 + 7 * 24 * 60 * 60 * 1000 + 60_000;
            vi.setSystemTime(afterTtl);
            rerender({ enabled: false });

            expect(flushNow(result)).toEqual(
                expect.objectContaining({
                    status: 'skipped',
                    reason: 'disabled',
                }),
            );
            expect(result.current.snapshotState.status).not.toBe(
                'verified-current',
            );
        } finally {
            vi.useRealTimers();
        }
    });

    it('validator recoverability konsisten: token baseLockVersion rusak di storage tidak diklaim already-current dan ditulis ulang', () => {
        const { result } = renderHook(() =>
            useLocalAutosave(
                { judul: 'periksa token valid' },
                {
                    key: KEY,
                    serverUpdatedAt: '2026-12-12T09:00:00Z',
                    serverLockVersion: 2,
                    enabled: true,
                },
            ),
        );

        expect(flushNow(result).status).toBe('verified');

        // Rusak baseLockVersion di storage (akan ditolak readBackup saat reload) tanpa mengubah data.
        window.localStorage.setItem(
            KEY,
            JSON.stringify({
                version: 1,
                savedAt: Date.now(),
                baseVersion: Date.parse('2026-12-12T09:00:00Z'),
                baseLockVersion: -5,
                data: { judul: 'periksa token valid' },
            }),
        );

        expect(flushNow(result).status).toBe('verified');

        const repaired = JSON.parse(
            window.localStorage.getItem(KEY) ?? 'null',
        ) as { baseLockVersion: number | null } | null;
        expect(repaired?.baseLockVersion).toBe(2);
    });
});
