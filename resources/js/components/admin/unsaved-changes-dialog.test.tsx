import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AutosaveSnapshotState } from '@/hooks/use-local-autosave';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';

function renderDialog(
    autosaveState: AutosaveSnapshotState | null,
    isProcessing = false,
) {
    const onStay = vi.fn();
    const onLeave = vi.fn();

    render(
        <UnsavedChangesDialog
            open
            autosaveState={autosaveState}
            isProcessing={isProcessing}
            onStay={onStay}
            onLeave={onLeave}
        />,
    );

    return { onStay, onLeave };
}

describe('UnsavedChangesDialog', () => {
    it('hanya mengklaim tercadangkan untuk snapshot terverifikasi isi terkini', () => {
        renderDialog({ status: 'verified-current', savedAt: Date.now() });

        expect(
            screen.getByText(/telah dicadangkan sebagai draf lokal/i),
        ).toBeDefined();
        expect(
            screen.getByRole('button', { name: 'Tinggalkan halaman' }),
        ).toBeDefined();
        expect(screen.queryByText(/bisa hilang/i)).toBeNull();
    });

    it.each([
        [
            'flush gagal (storage penuh)',
            { status: 'failed', reason: 'storage-error' },
            /tidak tercadangkan/i,
        ],
        [
            'snapshot lama, ketikan baru belum tercadangkan',
            { status: 'stale', savedAt: Date.now() },
            /belum mencakup perubahan terbaru/i,
        ],
        [
            'backup pending belum diputuskan',
            { status: 'skipped', reason: 'backup-pending' },
            /belum Anda putuskan/i,
        ],
        [
            'logout di tab lain',
            { status: 'skipped', reason: 'logged-out' },
            /tidak dicadangkan/i,
        ],
        ['tanpa autosave sama sekali', null, /belum terbukti tercadangkan/i],
    ] as const)(
        '%s: tidak mengklaim aman dan keluar adalah konfirmasi kehilangan data',
        (_label, state, reasonPattern) => {
            const { onLeave } = renderDialog(
                state as AutosaveSnapshotState | null,
            );

            expect(screen.getByText(reasonPattern)).toBeDefined();
            // Sarankan tetap/simpan server/salin, dan peringatkan kehilangan.
            expect(screen.getByText(/salin isi tulisan/i)).toBeDefined();
            expect(screen.getByText(/bisa hilang/i)).toBeDefined();
            expect(
                screen.queryByText(/telah dicadangkan sebagai draf lokal/i),
            ).toBeNull();

            const leaveButton = screen.getByRole('button', {
                name: 'Keluar dan risiko kehilangan perubahan',
            });
            fireEvent.click(leaveButton);
            expect(onLeave).toHaveBeenCalledOnce();
        },
    );

    it('submit masih berjalan: hasil belum pasti walau draf lokal terverifikasi', () => {
        renderDialog({ status: 'verified-current', savedAt: Date.now() }, true);

        expect(screen.getByText(/hasilnya belum diketahui/i)).toBeDefined();
        expect(screen.getByText(/bisa hilang/i)).toBeDefined();
        expect(
            screen.getByRole('button', {
                name: 'Keluar dan risiko kehilangan perubahan',
            }),
        ).toBeDefined();
        expect(
            screen.queryByRole('button', { name: 'Tinggalkan halaman' }),
        ).toBeNull();
    });
});
