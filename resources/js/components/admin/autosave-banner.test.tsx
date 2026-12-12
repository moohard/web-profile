import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AutosaveBanner } from './autosave-banner';

describe('AutosaveBanner', () => {
    it('menawarkan pulihkan dan buang', () => {
        const onRestore = vi.fn();
        const onDiscard = vi.fn();

        render(
            <AutosaveBanner
                savedAt={Date.parse('2026-12-12T10:00:00Z')}
                onRestore={onRestore}
                onDiscard={onDiscard}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Pulihkan' }));
        expect(onRestore).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByRole('button', { name: 'Buang' }));
        expect(onDiscard).toHaveBeenCalledOnce();
    });

    it('memperingatkan konflik bila server berubah setelah draft dibuat', () => {
        render(
            <AutosaveBanner
                savedAt={Date.parse('2026-12-12T10:00:00Z')}
                conflict={true}
                onRestore={vi.fn()}
                onDiscard={vi.fn()}
            />,
        );

        expect(screen.getByText(/server berubah/i)).toBeDefined();
        expect(screen.getByText(/menimpa/i)).toBeDefined();
    });

    it('tanpa peringatan bila tidak ada konflik', () => {
        render(
            <AutosaveBanner
                savedAt={Date.parse('2026-12-12T10:00:00Z')}
                onRestore={vi.fn()}
                onDiscard={vi.fn()}
            />,
        );

        expect(screen.queryByText(/server berubah/i)).toBeNull();
    });

    it('menandai dasar tak dikenal untuk snapshot lama', () => {
        render(
            <AutosaveBanner
                savedAt={Date.parse('2026-12-12T10:00:00Z')}
                unknownBase={true}
                onRestore={vi.fn()}
                onDiscard={vi.fn()}
            />,
        );

        expect(screen.getByText(/dasar.*tidak diketahui/i)).toBeDefined();
    });
});
