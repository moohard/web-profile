import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AutosaveSnapshotState } from '@/hooks/use-local-autosave';
import { EditorSaveStatus } from './editor-save-status';

function renderStatus(autosaveState: AutosaveSnapshotState) {
    return render(
        <EditorSaveStatus
            isDirty
            isProcessing={false}
            autosaveState={autosaveState}
            hasConflict={false}
        />,
    );
}

describe('EditorSaveStatus', () => {
    it('draf lokal tersimpan hanya untuk snapshot terverifikasi isi terkini', () => {
        renderStatus({ status: 'verified-current', savedAt: Date.now() });

        expect(screen.getByTestId('editor-save-status').dataset.status).toBe(
            'local-draft',
        );
        expect(screen.getByText(/draf lokal tersimpan/i)).toBeDefined();
    });

    it('snapshot lama tidak diklaim mencakup ketikan terbaru', () => {
        renderStatus({ status: 'stale', savedAt: Date.now() });

        expect(screen.getByTestId('editor-save-status').dataset.status).toBe(
            'autosave-stale',
        );
        expect(
            screen.getByText(/ketikan terbaru belum tercadangkan/i),
        ).toBeDefined();
        expect(screen.queryByText(/draf lokal tersimpan/i)).toBeNull();
    });

    it('flush gagal ditampilkan sebagai peringatan, bukan tersimpan', () => {
        renderStatus({ status: 'failed', reason: 'storage-error' });

        expect(screen.getByTestId('editor-save-status').dataset.status).toBe(
            'autosave-failed',
        );
        expect(screen.getByText(/cadangan lokal gagal/i)).toBeDefined();
        expect(screen.queryByText(/draf lokal tersimpan/i)).toBeNull();
    });
});
