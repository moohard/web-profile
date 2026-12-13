import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaPicker } from './media-picker';

const getSpy = vi.fn();
const postSpy = vi.fn();
const cancelSpy = vi.fn();

vi.mock('@inertiajs/react', () => ({
    useHttp: () => ({
        get: (...args: unknown[]) => {
            getSpy(...args);
            const options = args[1] as
                | {
                      onSuccess?: (res: unknown) => void;
                  }
                | undefined;
            options?.onSuccess?.({
                data: [
                    {
                        id: 42,
                        file_name: 'gedung-utama.jpg',
                        url: '/storage/42/gedung-utama.jpg',
                        thumb_url: '/storage/42/conversions/thumb.webp',
                        alt: 'Gedung Utama',
                    },
                ],
                meta: {
                    current_page: 1,
                    last_page: 2,
                    total: 25,
                },
            });

            return Promise.resolve();
        },
        post: (...args: unknown[]) => {
            postSpy(...args);
            const options = args[1] as
                | {
                      onSuccess?: (res: unknown) => void;
                  }
                | undefined;
            options?.onSuccess?.({
                data: {
                    id: 99,
                    file_name: 'unggah-baru.jpg',
                    url: '/storage/99/unggah-baru.jpg',
                    thumb_url: '/storage/99/unggah-baru.jpg',
                    alt: '',
                },
            });

            return Promise.resolve();
        },
        transform: vi.fn(),
        processing: false,
        cancel: cancelSpy,
    }),
}));

describe('MediaPicker', () => {
    beforeEach(() => {
        getSpy.mockClear();
        postSpy.mockClear();
        cancelSpy.mockClear();
    });

    it('menampilkan kotak pencarian, pagination, dan memilih item media tanpa navigasi halaman', () => {
        const onPick = vi.fn();
        render(<MediaPicker onPick={onPick} />);

        fireEvent.click(screen.getByTestId('media-picker-trigger'));

        expect(screen.getByPlaceholderText(/cari nama berkas/i)).toBeDefined();
        expect(screen.getByTestId('media-picker-next-page')).toBeDefined();

        fireEvent.change(screen.getByPlaceholderText(/cari nama berkas/i), {
            target: { value: 'gedung' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Cari' }));

        expect(getSpy).toHaveBeenLastCalledWith(
            expect.stringContaining('search=gedung'),
            expect.any(Object),
        );

        fireEvent.click(screen.getByTestId('media-item-42'));
        expect(onPick).toHaveBeenCalledWith(42, '/storage/42/gedung-utama.jpg');
    });
});
