import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RevisionHistoryDialog } from './revision-history-dialog';

const REVISIONS = [
    {
        id: 2,
        title: 'Judul baru',
        body: '<p>Isi baru</p>',
        author_name: 'Sistem',
        created_at: '2026-12-12T10:00:00+07:00',
    },
    {
        id: 1,
        title: 'Judul lama',
        body: '<p>Isi lama</p>',
        author_name: 'Budi',
        created_at: '2026-12-11T10:00:00+07:00',
    },
];

function mockRevisions(): void {
    vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
            Response.json({ revisions: REVISIONS }),
        ) as typeof fetch,
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('RevisionHistoryDialog', () => {
    it('memuat dan menampilkan daftar revisi terbaru dulu', async () => {
        mockRevisions();

        render(
            <RevisionHistoryDialog
                endpoint="/admin/posts/1/revisions?language_id=1"
                languageName="Indonesia"
                onRestore={vi.fn()}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));

        const items = await screen.findAllByTestId(/^revision-history-item-/);

        expect(items).toHaveLength(2);
        expect(items[0]?.textContent ?? '').toMatch(/Judul baru/);
        expect(items[1]?.textContent ?? '').toMatch(/Judul lama/);
    });

    it('memulihkan revisi terpilih ke form', async () => {
        mockRevisions();
        const onRestore = vi.fn();

        render(
            <RevisionHistoryDialog
                endpoint="/admin/posts/1/revisions?language_id=1"
                languageName="Indonesia"
                onRestore={onRestore}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));

        const items = await screen.findAllByTestId(/^revision-history-item-/);
        fireEvent.click(items[1] as HTMLElement);
        fireEvent.click(
            screen.getByRole('button', { name: 'Pulihkan ke form' }),
        );

        expect(onRestore).toHaveBeenCalledWith({
            title: 'Judul lama',
            body: '<p>Isi lama</p>',
        });
    });

    it('menampilkan pesan sesi berakhir saat server mengembalikan 419', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(
                async () => new Response('<html></html>', { status: 419 }),
            ) as typeof fetch,
        );

        render(
            <RevisionHistoryDialog
                endpoint="/admin/posts/1/revisions?language_id=1"
                languageName="Indonesia"
                onRestore={vi.fn()}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));

        expect(await screen.findByText(/sesi berakhir/i)).toBeDefined();
    });
});
