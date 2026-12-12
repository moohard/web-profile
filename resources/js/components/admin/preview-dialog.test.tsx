import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreviewDialog } from './preview-dialog';

type PostPreview = { title: string; body: string };

function renderDialog() {
    return render(
        <PreviewDialog<{ title: string }, PostPreview>
            endpoint="/admin/posts/preview"
            payload={() => ({ title: 'Draft' })}
            emptyTitle="Pratinjau Artikel"
            previewTitle={(preview) => preview.title}
            renderPreview={(preview) => (
                <article data-testid="preview-body">{preview.body}</article>
            )}
        />,
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('PreviewDialog', () => {
    it('menampilkan pratinjau tersanitasi dari server', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    preview: { title: 'Draft', body: '<p>Isi</p>' },
                }),
            ) as typeof fetch,
        );

        renderDialog();
        fireEvent.click(screen.getByRole('button', { name: 'Pratinjau' }));

        expect(await screen.findByTestId('preview-body')).toBeDefined();
        expect(screen.getByText('Draft')).toBeDefined();
    });

    it('mengganti lebar bingkai saat viewport dipilih', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    preview: { title: 'Draft', body: '<p>Isi</p>' },
                }),
            ) as typeof fetch,
        );

        renderDialog();
        fireEvent.click(screen.getByRole('button', { name: 'Pratinjau' }));
        await screen.findByTestId('preview-frame');

        fireEvent.click(screen.getByTestId('preview-viewport-mobile'));

        expect(
            screen.getByTestId('preview-frame').getAttribute('style'),
        ).toMatch(/375px/);
    });

    it('menampilkan pesan galat server saat respons 500 HTML', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(
                async () => new Response('<html></html>', { status: 500 }),
            ) as typeof fetch,
        );

        renderDialog();
        fireEvent.click(screen.getByRole('button', { name: 'Pratinjau' }));

        expect(await screen.findByText(/server bermasalah/i)).toBeDefined();
    });
});
