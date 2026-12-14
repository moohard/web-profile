import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GlobalSearchDialog } from './global-search-dialog';

type HttpGetOptions = {
    onSuccess?: (response: unknown) => void;
    onHttpException?: (response?: unknown) => void;
    onNetworkError?: (error?: unknown) => void;
};

type PendingRequest = {
    url: string;
    deliverSuccess: (payload: unknown) => void;
    deliverHttpException: () => void;
    deliverNetworkError: () => void;
};

const mockState = vi.hoisted(() => ({
    getSpy: vi.fn(),
    cancelSpy: vi.fn(),
    visitSpy: vi.fn(),
    mode: 'success' as
        'success' | 'pending' | 'http-exception' | 'network-error',
    response: { groups: [] } as unknown,
    pending: null as PendingRequest | null,
    pageProps: {
        auth: {
            user: {
                id: 1,
                permissions: [
                    'posts.create',
                    'posts.viewAny',
                    'pages.create',
                    'pages.viewAny',
                    'media.viewAny',
                    'settings.viewAny',
                    'admin.access-appearance',
                ],
            },
        },
        contentTypes: [
            { slug: 'jadwal-sidang', name: 'Jadwal Sidang' },
            { slug: 'news', name: 'Berita' },
        ],
    } as Record<string, unknown>,
}));

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');

    function useHttp() {
        const [processing, setProcessing] = React.useState(false);

        function get(url: string, options?: HttpGetOptions) {
            mockState.getSpy(url, options);

            if (mockState.mode === 'http-exception') {
                options?.onHttpException?.({ status: 500 });

                return Promise.resolve();
            }

            if (mockState.mode === 'network-error') {
                options?.onNetworkError?.(new Error('Network Error'));

                return Promise.resolve();
            }

            if (mockState.mode === 'pending') {
                setProcessing(true);
                mockState.pending = {
                    url,
                    deliverSuccess: (payload: unknown) => {
                        setProcessing(false);
                        options?.onSuccess?.(payload);
                    },
                    deliverHttpException: () => {
                        setProcessing(false);
                        options?.onHttpException?.({ status: 500 });
                    },
                    deliverNetworkError: () => {
                        setProcessing(false);
                        options?.onNetworkError?.(new Error('Network Error'));
                    },
                };

                return Promise.resolve();
            }

            options?.onSuccess?.(mockState.response);

            return Promise.resolve();
        }

        function cancel() {
            mockState.cancelSpy();
            mockState.pending = null;
            setProcessing(false);
        }

        return {
            get,
            processing,
            cancel,
        };
    }

    return {
        Link: ({
            href,
            children,
            ...props
        }: {
            href: string;
            children: React.ReactNode;
        }) => (
            <a href={href} {...props}>
                {children}
            </a>
        ),
        usePage: () => ({
            props: mockState.pageProps,
        }),
        useHttp,
        router: {
            visit: mockState.visitSpy,
        },
    };
});

describe('GlobalSearchDialog', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mockState.getSpy.mockClear();
        mockState.cancelSpy.mockClear();
        mockState.visitSpy.mockClear();
        mockState.mode = 'success';
        mockState.response = { groups: [] };
        mockState.pending = null;
        mockState.pageProps = {
            auth: {
                user: {
                    id: 1,
                    permissions: [
                        'posts.create',
                        'posts.viewAny',
                        'pages.create',
                        'pages.viewAny',
                        'media.viewAny',
                        'settings.viewAny',
                        'admin.access-appearance',
                    ],
                },
            },
            contentTypes: [
                { slug: 'jadwal-sidang', name: 'Jadwal Sidang' },
                { slug: 'news', name: 'Berita' },
            ],
        };
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('merender tombol pemicu dengan teks aksesibel Cari cepat dan petunjuk pintasan Ctrl K', () => {
        render(<GlobalSearchDialog />);

        const trigger = screen.getByTestId('global-search-trigger');
        expect(trigger).toBeDefined();
        expect(screen.getByRole('button', { name: /cari cepat/i })).toBe(
            trigger,
        );
        expect(within(trigger).getByText('Ctrl K')).toBeDefined();
    });

    it('membuka dialog dengan Ctrl+K maupun Meta+K, memfokuskan input, dan menampilkan aksi cepat sesuai izin tanpa memanggil server', () => {
        mockState.pageProps = {
            auth: {
                user: {
                    id: 2,
                    permissions: ['posts.create', 'posts.viewAny'],
                },
            },
            contentTypes: [{ slug: 'news', name: 'Berita' }],
        };

        render(<GlobalSearchDialog />);

        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

        const dialog = screen.getByTestId('global-search-dialog');
        const input = screen.getByTestId('global-search-input');

        expect(dialog).toBeDefined();
        expect(document.activeElement).toBe(input);
        expect(within(dialog).getByText('Pintasan & Menu')).toBeDefined();
        expect(
            within(dialog).getByText('Tulis Konten / Berita Baru'),
        ).toBeDefined();
        // Tidak memiliki izin settings.viewAny -> pintasan kontak disembunyikan
        expect(
            within(dialog).queryByText('Ubah Nomor Kontak, Alamat & WhatsApp'),
        ).toBeNull();
        expect(mockState.getSpy).not.toHaveBeenCalled();

        // Meta+K pada document menutup dialog kembali
        fireEvent.keyDown(document, { key: 'k', metaKey: true });
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();

        // Meta+K lagi membuka kembali dan memfokuskan input
        fireEvent.keyDown(document, { key: 'k', metaKey: true });
        expect(screen.getByTestId('global-search-dialog')).toBeDefined();
        expect(document.activeElement).toBe(
            screen.getByTestId('global-search-input'),
        );
        expect(mockState.getSpy).not.toHaveBeenCalled();
    });

    it('memfilter aksi cepat di sisi klien saja dan tidak memanggil server saat panjang kueri < 2 karakter', () => {
        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'k' } });

        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(mockState.getSpy).not.toHaveBeenCalled();
        expect(
            screen.getByText('Ubah Nomor Kontak, Alamat & WhatsApp'),
        ).toBeDefined();

        // Spasi di sekitar 1 karakter tetap dianggap < 2 karakter
        fireEvent.change(input, { target: { value: '   b   ' } });

        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(mockState.getSpy).not.toHaveBeenCalled();
    });

    it('menjalankan debounce ~200ms untuk kueri >= 2 karakter dan menampilkan grup server bersama aksi cepat klien', () => {
        mockState.response = {
            groups: [
                {
                    key: 'posts',
                    label: 'Konten',
                    items: [
                        {
                            id: 'post:11',
                            title: 'Pengumuman Sidang Keliling',
                            subtitle: 'Pengumuman',
                            badge: 'Terbit',
                            href: '/admin/posts/11/edit',
                        },
                    ],
                },
                {
                    key: 'pages',
                    label: 'Halaman',
                    items: [
                        {
                            id: 'page:4',
                            title: 'Tata Tertib Ruang Sidang',
                            subtitle: 'Halaman Statis',
                            badge: 'Terbit',
                            href: '/admin/pages/4/edit',
                        },
                    ],
                },
                {
                    key: 'media',
                    label: 'Pustaka Media',
                    items: [
                        {
                            id: 'media:21',
                            title: 'denah-ruang-sidang.pdf',
                            subtitle: 'denah-ruang-sidang.pdf',
                            badge: 'PDF',
                            href: '/admin/media?search=denah-ruang-sidang.pdf',
                        },
                    ],
                },
                {
                    key: 'menus',
                    label: 'Navigasi Menu',
                    items: [
                        {
                            id: 'menu-item:7',
                            title: 'Info Sidang Hari Ini',
                            subtitle: 'Menu Utama',
                            badge: 'Menu Header',
                            href: '/admin/menus',
                        },
                    ],
                },
            ],
        };

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'sidang' } });

        // Belum 200ms -> belum memanggil server
        act(() => {
            vi.advanceTimersByTime(150);
        });
        expect(mockState.getSpy).not.toHaveBeenCalled();

        // Mencapai 200ms -> memanggil /admin/search?q=sidang
        act(() => {
            vi.advanceTimersByTime(50);
        });
        expect(mockState.getSpy).toHaveBeenCalledTimes(1);
        expect(mockState.getSpy).toHaveBeenCalledWith(
            '/admin/search?q=sidang',
            expect.any(Object),
        );

        const dialog = screen.getByTestId('global-search-dialog');
        // Grup klien (Jadwal Sidang) + 4 grup server tampil bersama
        expect(within(dialog).getByText('Pintasan & Menu')).toBeDefined();
        expect(within(dialog).getByText('Jadwal Sidang')).toBeDefined();
        expect(within(dialog).getByText('Konten')).toBeDefined();
        expect(
            within(dialog).getByText('Pengumuman Sidang Keliling'),
        ).toBeDefined();
        expect(within(dialog).getByText('Halaman')).toBeDefined();
        expect(
            within(dialog).getByText('Tata Tertib Ruang Sidang'),
        ).toBeDefined();
        expect(within(dialog).getByText('Pustaka Media')).toBeDefined();
        expect(
            within(dialog).getByText('denah-ruang-sidang.pdf'),
        ).toBeDefined();
        expect(within(dialog).getByText('Navigasi Menu')).toBeDefined();
        expect(within(dialog).getByText('Info Sidang Hari Ini')).toBeDefined();
    });

    it('mendukung navigasi keyboard ArrowDown, ArrowUp, Home, End lintas grup serta Enter untuk router.visit', () => {
        mockState.response = {
            groups: [
                {
                    key: 'posts',
                    label: 'Konten',
                    items: [
                        {
                            id: 'post:11',
                            title: 'Pengumuman Sidang Keliling',
                            subtitle: 'Pengumuman',
                            badge: 'Terbit',
                            href: '/admin/posts/11/edit',
                        },
                    ],
                },
                {
                    key: 'pages',
                    label: 'Halaman',
                    items: [
                        {
                            id: 'page:4',
                            title: 'Tata Tertib Ruang Sidang',
                            subtitle: 'Halaman Statis',
                            badge: 'Terbit',
                            href: '/admin/pages/4/edit',
                        },
                    ],
                },
            ],
        };

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'sidang' } });
        act(() => {
            vi.advanceTimersByTime(200);
        });

        // Total opsi: [0] Jadwal Sidang (Pintasan & Menu), [1] Pengumuman Sidang Keliling (Konten), [2] Tata Tertib Ruang Sidang (Halaman)
        const options = screen.getAllByRole('option');
        expect(options).toHaveLength(3);
        expect(options[0]?.getAttribute('aria-selected')).toBe('true');
        expect(input.getAttribute('aria-activedescendant')).toBe(
            options[0]?.id,
        );

        // ArrowDown -> indeks 1
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(options[1]?.getAttribute('aria-selected')).toBe('true');
        expect(input.getAttribute('aria-activedescendant')).toBe(
            options[1]?.id,
        );

        // End -> indeks terakhir (2)
        fireEvent.keyDown(input, { key: 'End' });
        expect(options[2]?.getAttribute('aria-selected')).toBe('true');
        expect(input.getAttribute('aria-activedescendant')).toBe(
            options[2]?.id,
        );

        // ArrowDown dari indeks terakhir -> membungkus kembali ke 0
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(options[0]?.getAttribute('aria-selected')).toBe('true');

        // ArrowUp dari 0 -> membungkus ke indeks terakhir (2)
        fireEvent.keyDown(input, { key: 'ArrowUp' });
        expect(options[2]?.getAttribute('aria-selected')).toBe('true');

        // Home -> kembali ke indeks 0, lalu ArrowDown -> indeks 1 (/admin/posts/11/edit)
        fireEvent.keyDown(input, { key: 'Home' });
        expect(options[0]?.getAttribute('aria-selected')).toBe('true');

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(options[1]?.getAttribute('aria-selected')).toBe('true');

        // Enter menutup dialog dan memanggil router.visit(selectedItem.href)
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockState.visitSpy).toHaveBeenCalledTimes(1);
        expect(mockState.visitSpy).toHaveBeenCalledWith('/admin/posts/11/edit');
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();
    });

    it('menutup dialog dan memanggil router.visit saat item diklik dengan tetikus', () => {
        mockState.response = {
            groups: [
                {
                    key: 'pages',
                    label: 'Halaman',
                    items: [
                        {
                            id: 'page:9',
                            title: 'Profil Pengadilan',
                            subtitle: 'Halaman Statis',
                            badge: 'Terbit',
                            href: '/admin/pages/9/edit',
                        },
                    ],
                },
            ],
        };

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'pengadilan' } });
        act(() => {
            vi.advanceTimersByTime(200);
        });

        fireEvent.click(screen.getByText('Profil Pengadilan'));

        expect(mockState.visitSpy).toHaveBeenCalledTimes(1);
        expect(mockState.visitSpy).toHaveBeenCalledWith('/admin/pages/9/edit');
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();
    });

    it('menampilkan status kosong berbahasa Indonesia beserta petunjuk setelah pemuatan selesai tanpa hasil', () => {
        mockState.mode = 'pending';

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'zzztidakada' } });

        // Selama debounce maupun saat HTTP masih berjalan, belum boleh menampilkan pesan kosong
        expect(
            screen.queryByText('Tidak ditemukan hasil untuk "zzztidakada"'),
        ).toBeNull();

        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(mockState.pending).not.toBeNull();
        expect(
            screen.queryByText('Tidak ditemukan hasil untuk "zzztidakada"'),
        ).toBeNull();

        // Selesaikan respons kosong dari server
        act(() => {
            mockState.pending?.deliverSuccess({ groups: [] });
        });

        expect(
            screen.getByText('Tidak ditemukan hasil untuk "zzztidakada"'),
        ).toBeDefined();
        expect(screen.getByText(/coba kata kunci lain/i)).toBeDefined();
    });

    it('menampilkan pemberitahuan non-blocking saat onHttpException atau onNetworkError tanpa mematikan aksi cepat klien', () => {
        mockState.mode = 'http-exception';

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'whatsapp' } });
        act(() => {
            vi.advanceTimersByTime(200);
        });

        expect(screen.getByRole('alert')).toBeDefined();
        // Aksi cepat klien yang cocok tetap tampil dan bisa dijalankan
        const contactOption = screen.getByText(
            'Ubah Nomor Kontak, Alamat & WhatsApp',
        );
        expect(contactOption).toBeDefined();

        // Uji juga onNetworkError
        mockState.mode = 'network-error';
        fireEvent.change(input, { target: { value: 'telepon' } });
        act(() => {
            vi.advanceTimersByTime(200);
        });

        expect(screen.getByRole('alert')).toBeDefined();
        fireEvent.click(
            screen.getByText('Ubah Nomor Kontak, Alamat & WhatsApp'),
        );

        expect(mockState.visitSpy).toHaveBeenCalledWith(
            '/admin/website-settings?tab=contact',
        );
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();
    });

    it('membatalkan permintaan HTTP yang sedang berjalan melalui cancel() saat kueri berubah atau dialog ditutup', () => {
        mockState.mode = 'pending';

        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');

        fireEvent.change(input, { target: { value: 'sidang' } });
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(mockState.getSpy).toHaveBeenCalledTimes(1);

        mockState.cancelSpy.mockClear();

        // Mengubah kueri membatalkan permintaan sebelumnya
        fireEvent.change(input, { target: { value: 'berita' } });
        expect(mockState.cancelSpy).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(mockState.getSpy).toHaveBeenCalledTimes(2);

        mockState.cancelSpy.mockClear();

        // Menutup dialog (mis. dengan Ctrl+K / Escape) membatalkan permintaan yang sedang berjalan
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        expect(mockState.cancelSpy).toHaveBeenCalledTimes(1);

        // Membuka kembali, mengetik kueri baru, lalu menutup dengan Escape sebelum 200ms membatalkan timer debounce
        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const reopenedInput = screen.getByTestId('global-search-input');
        mockState.getSpy.mockClear();
        mockState.cancelSpy.mockClear();

        fireEvent.change(reopenedInput, { target: { value: 'jadwal' } });
        fireEvent.keyDown(reopenedInput, { key: 'Escape' });

        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(mockState.cancelSpy).toHaveBeenCalled();
        expect(mockState.getSpy).not.toHaveBeenCalled();
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();
    });

    it('aman ketika usePage().props tidak memiliki auth/contentTypes dan terpasang di AppSidebarHeader bersama tombol Lihat website', () => {
        mockState.pageProps = {};

        render(
            <SidebarProvider>
                <TooltipProvider>
                    <AppSidebarHeader breadcrumbs={[]} />
                </TooltipProvider>
            </SidebarProvider>,
        );

        const trigger = screen.getByTestId('global-search-trigger');
        const viewWebsite = screen.getByTestId('header-view-website');

        expect(trigger).toBeDefined();
        expect(viewWebsite).toBeDefined();
        expect(trigger.parentElement).toBe(viewWebsite.parentElement);
    });

    it('menjaga fokus tetap pada input saat dialog dibuka kembali segera setelah navigasi Enter maupun toggle cepat Ctrl+K, serta memulihkan fokus ke tombol pemicu saat ditutup normal', () => {
        render(<GlobalSearchDialog />);

        const trigger = screen.getByTestId('global-search-trigger');

        // 1. Buka dialog, pilih item via Enter (memicu penutupan + router.visit), lalu segera buka kembali dengan Ctrl+K
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        const firstInput = screen.getByTestId('global-search-input');
        expect(document.activeElement).toBe(firstInput);

        fireEvent.keyDown(firstInput, { key: 'Enter' });
        expect(mockState.visitSpy).toHaveBeenCalledTimes(1);

        // Buka kembali sebelum callback setTimeout(..., 0) onUnmountAutoFocus milik FocusScope sebelumnya sempat berjalan
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        const reopenedInput = screen.getByTestId('global-search-input');

        act(() => {
            vi.advanceTimersByTime(50);
        });

        // Fokus tidak boleh dicuri kembali ke global-search-trigger oleh cleanup sesi dialog sebelumnya
        expect(document.activeElement).toBe(reopenedInput);

        // 2. Toggle cepat Ctrl+K (tutup) -> Ctrl+K (buka lagi) juga tetap memfokuskan input
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        const quickToggledInput = screen.getByTestId('global-search-input');

        act(() => {
            vi.advanceTimersByTime(50);
        });

        expect(document.activeElement).toBe(quickToggledInput);

        // 3. Penutupan normal via Escape tanpa membuka kembali tetap mengembalikan fokus ke tombol pemicu
        fireEvent.keyDown(quickToggledInput, { key: 'Escape' });
        act(() => {
            vi.advanceTimersByTime(50);
        });

        expect(document.activeElement).toBe(trigger);
    });

    it('tetap memanggil preventDefault namun tidak menutup atau mereset dialog saat Ctrl+K ditahan (repeat: true)', () => {
        render(<GlobalSearchDialog />);

        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        const input = screen.getByTestId(
            'global-search-input',
        ) as HTMLInputElement;
        fireEvent.change(input, { target: { value: 'kontak' } });

        const repeatedEvent = new KeyboardEvent('keydown', {
            key: 'k',
            ctrlKey: true,
            repeat: true,
            bubbles: true,
            cancelable: true,
        });

        act(() => {
            window.dispatchEvent(repeatedEvent);
        });

        expect(repeatedEvent.defaultPrevented).toBe(true);
        expect(screen.getByTestId('global-search-dialog')).toBeDefined();
        expect(input.value).toBe('kontak');
    });

    it('mengabaikan tombol Enter dan navigasi panah selama komposisi IME aktif (isComposing: true)', () => {
        render(<GlobalSearchDialog />);

        fireEvent.click(screen.getByTestId('global-search-trigger'));
        const input = screen.getByTestId('global-search-input');
        const options = screen.getAllByRole('option');

        expect(options.length).toBeGreaterThan(1);
        expect(options[0]?.getAttribute('aria-selected')).toBe('true');

        fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
        expect(options[0]?.getAttribute('aria-selected')).toBe('true');

        fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
        expect(mockState.visitSpy).not.toHaveBeenCalled();
        expect(screen.getByTestId('global-search-dialog')).toBeDefined();

        fireEvent.keyDown(input, { key: 'Enter', isComposing: false });
        expect(mockState.visitSpy).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('global-search-dialog')).toBeNull();
    });
});
