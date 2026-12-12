import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PublishBox } from './publish-box';

function renderBox() {
    return render(
        <PublishBox
            idPrefix="post"
            languageId={1}
            languageCode="id"
            languageName="Indonesia"
            status="Draft"
            onStatusChange={vi.fn()}
            processing={false}
            cancelHref="/admin/posts"
            translationsSummary={[
                {
                    languageCode: 'id',
                    languageName: 'Indonesia',
                    status: 'Draft',
                    hasTitle: true,
                },
                {
                    languageCode: 'en',
                    languageName: 'English',
                    status: 'Published',
                    hasTitle: true,
                },
            ]}
        />,
    );
}

describe('PublishBox', () => {
    it('tombol utama menegaskan cakupan simpan semua bahasa', () => {
        renderBox();

        expect(
            screen.getByRole('button', { name: 'Simpan semua perubahan' }),
        ).toBeDefined();
        expect(
            screen.queryByRole('button', { name: 'Simpan draft' }),
        ).toBeNull();
    });

    it('menampilkan ringkasan status setiap bahasa', () => {
        renderBox();

        // Baris ringkasan memakai format "Nama (KODE)".
        expect(
            screen.getByText(/Indonesia \(ID\)/, { selector: 'span' }),
        ).toBeDefined();
        expect(
            screen.getByText(/English \(EN\)/, { selector: 'span' }),
        ).toBeDefined();
        // Badge Terbit untuk EN yang Published, Draft untuk ID.
        expect(screen.getByText('Terbit')).toBeDefined();
        expect(screen.getAllByText('Draft').length).toBeGreaterThan(0);
    });

    it('menandai bahasa tanpa judul sebagai tidak tersimpan', () => {
        render(
            <PublishBox
                idPrefix="post"
                languageId={1}
                languageCode="id"
                languageName="Indonesia"
                status="Draft"
                onStatusChange={vi.fn()}
                processing={false}
                cancelHref="/admin/posts"
                translationsSummary={[
                    {
                        languageCode: 'id',
                        languageName: 'Indonesia',
                        status: 'Draft',
                        hasTitle: true,
                    },
                    {
                        languageCode: 'en',
                        languageName: 'English',
                        status: 'Draft',
                        hasTitle: false,
                    },
                ]}
            />,
        );

        expect(screen.getByText(/tidak tersimpan/)).toBeDefined();
    });
});
