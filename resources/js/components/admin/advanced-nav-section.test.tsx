import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AdvancedNavSection } from './advanced-nav-section';

function sectionNode() {
    return (
        <SidebarProvider>
            <TooltipProvider>
                <AdvancedNavSection group="ai" label="AI" items={ITEMS} />
            </TooltipProvider>
        </SidebarProvider>
    );
}

function renderSection() {
    return render(sectionNode());
}

const urlState = { currentUrl: '/admin/dashboard', activeHref: '' };

vi.mock('@/hooks/use-current-url', () => ({
    useCurrentUrl: () => ({
        currentUrl: urlState.currentUrl,
        isCurrentUrl: (href: string) => href === urlState.activeHref,
        isCurrentOrParentUrl: (href: string) =>
            urlState.activeHref === href ||
            urlState.activeHref.startsWith(`${href}/`),
        whenCurrentUrl: () => null,
    }),
}));

vi.mock('@inertiajs/react', () => ({
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
        <a href={typeof href === 'string' ? href : '#'}>{children}</a>
    ),
}));

const ITEMS = [{ title: 'Konfigurasi AI', href: '/admin/ai' }];

beforeEach(() => {
    window.localStorage.clear();
    urlState.currentUrl = '/admin/dashboard';
    urlState.activeHref = '';
});

describe('AdvancedNavSection', () => {
    it('terbuka otomatis saat halaman aktif ada di dalamnya', () => {
        urlState.currentUrl = '/admin/ai';
        urlState.activeHref = '/admin/ai';

        renderSection();

        expect(screen.getByText('Konfigurasi AI')).toBeDefined();
    });

    it('pilihan tutup user dihormati walau halaman aktif di dalamnya', () => {
        urlState.currentUrl = '/admin/ai';
        urlState.activeHref = '/admin/ai';

        renderSection();

        expect(screen.getByText('Konfigurasi AI')).toBeDefined();

        fireEvent.click(screen.getByLabelText('Lanjutan AI'));

        expect(screen.queryByText('Konfigurasi AI')).toBeNull();
    });

    it('tetap terbuka di halaman turunan yang tak ada di menu', () => {
        urlState.currentUrl = '/admin/ai/create';
        urlState.activeHref = '/admin/ai/create';

        renderSection();

        expect(screen.getByText('Konfigurasi AI')).toBeDefined();
    });

    it('terbuka otomatis saat navigasi masuk ke dalamnya', () => {
        const { rerender } = renderSection();

        expect(screen.queryByText('Konfigurasi AI')).toBeNull();

        urlState.currentUrl = '/admin/ai';
        urlState.activeHref = '/admin/ai';
        rerender(sectionNode());

        expect(screen.getByText('Konfigurasi AI')).toBeDefined();
    });
});
