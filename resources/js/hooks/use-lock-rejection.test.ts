import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLockRejection } from './use-lock-rejection';

const PAGE_REJECTION =
    'Perubahan belum bisa disimpan karena versi data form ini tidak diketahui.';

/** Props halaman sebagaimana Inertia mengirimnya saat load awal. */
const pageState: { errors: Record<string, string> } = { errors: {} };

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: pageState }),
}));

describe('useLockRejection', () => {
    it('menampilkan penolakan lock_version yang dibawa props halaman', () => {
        // Tab pra-deploy ditolak → redirect back → 409 versi aset → full
        // reload: error sesi tiba di props, bukan lewat submit sesi ini.
        pageState.errors = { lock_version: PAGE_REJECTION };

        const { result } = renderHook(() => useLockRejection(undefined));

        expect(result.current.lockError).toBe(PAGE_REJECTION);
    });

    it('tanpa penolakan di halaman maupun submit, pesan kosong', () => {
        pageState.errors = {};

        const { result } = renderHook(() => useLockRejection(undefined));

        expect(result.current.lockError).toBeUndefined();
    });

    it('penolakan submit sesi ini mengungguli penolakan yang dibawa halaman', () => {
        pageState.errors = { lock_version: PAGE_REJECTION };

        const { result } = renderHook(() =>
            useLockRejection('Data ini baru saja diubah orang lain.'),
        );

        expect(result.current.lockError).toBe(
            'Data ini baru saja diubah orang lain.',
        );
    });

    it('submit atau rebase baru menghapus penolakan yang dibawa halaman', () => {
        // Form kini memegang token server — pesan lama tak boleh menempel.
        pageState.errors = { lock_version: PAGE_REJECTION };

        const { result } = renderHook(() => useLockRejection(undefined));

        act(() => {
            result.current.clearPageLockError();
        });

        expect(result.current.lockError).toBeUndefined();
    });

    it('penolakan yang dibawa halaman tak muncul kembali setelah dihapus', () => {
        // Mis. rebase lalu submit lagi: error useForm terisi lalu dibersihkan.
        pageState.errors = { lock_version: PAGE_REJECTION };

        const { result, rerender } = renderHook(
            ({ formLockError }: { formLockError: string | undefined }) =>
                useLockRejection(formLockError),
            {
                initialProps: {
                    formLockError: undefined as string | undefined,
                },
            },
        );

        rerender({ formLockError: 'ditolak' });
        act(() => {
            result.current.clearPageLockError();
        });
        rerender({ formLockError: undefined });

        expect(result.current.lockError).toBeUndefined();
    });
});
