import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AUTOSAVE_SCHEMA_VERSION,
    AUTOSAVE_TTL_MS,
    buildAutosaveKey,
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
});
