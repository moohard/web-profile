import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LanguageTabs from './language-tabs';

const languages = [
    { id: 1, code: 'id', name: 'Bahasa Indonesia' },
    { id: 2, code: 'en', name: 'English' },
    { id: 3, code: 'ar', name: 'Arabic' },
];

describe('LanguageTabs keyboard navigation & per-language error badges', () => {
    it('menerapkan roving tabIndex dan navigasi keyboard ArrowRight, ArrowLeft, Home, End sesuai WAI-ARIA Tabs', () => {
        render(<LanguageTabs languages={languages} idPrefix="post" />);

        const tabId = screen.getByTestId('post-language-tab-id');
        const tabEn = screen.getByTestId('post-language-tab-en');
        const tabAr = screen.getByTestId('post-language-tab-ar');

        expect(tabId.getAttribute('aria-selected')).toBe('true');
        expect(tabId.tabIndex).toBe(0);
        expect(tabEn.tabIndex).toBe(-1);
        expect(tabAr.tabIndex).toBe(-1);

        // ArrowRight: ID -> EN + fokus berpindah ke EN.
        tabId.focus();
        fireEvent.keyDown(tabId, { key: 'ArrowRight' });
        expect(tabEn.getAttribute('aria-selected')).toBe('true');
        expect(tabEn.tabIndex).toBe(0);
        expect(tabId.tabIndex).toBe(-1);
        expect(document.activeElement).toBe(tabEn);

        // End: EN -> AR.
        fireEvent.keyDown(tabEn, { key: 'End' });
        expect(tabAr.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabAr);

        // ArrowRight dari tab terakhir wrap-around ke tab pertama (ID).
        fireEvent.keyDown(tabAr, { key: 'ArrowRight' });
        expect(tabId.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabId);

        // ArrowLeft dari tab pertama wrap-around ke tab terakhir (AR), lalu Home kembali ke ID.
        fireEvent.keyDown(tabId, { key: 'ArrowLeft' });
        expect(tabAr.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabAr);

        fireEvent.keyDown(tabAr, { key: 'Home' });
        expect(tabId.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabId);
    });

    it('menandai tab bahasa nonaktif yang memiliki error validasi secara jelas dan aksesibel', () => {
        render(
            <LanguageTabs
                languages={languages}
                idPrefix="page"
                errors={{ 2: 'Judul Bahasa Inggris terlalu panjang.' }}
                renderPanel={(lang) => <p>Panel {lang.code}</p>}
            />,
        );

        const tabId = screen.getByTestId('page-language-tab-id');
        const tabEn = screen.getByTestId('page-language-tab-en');

        expect(tabId.getAttribute('data-has-error')).toBeNull();
        expect(tabEn.getAttribute('data-has-error')).toBe('true');
        expect(tabEn.getAttribute('aria-label')).toMatch(/perlu diperbaiki/i);
    });
});
