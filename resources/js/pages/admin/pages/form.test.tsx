import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PageForm from './form';

type SubmittedCall = {
    url: string;
    payload: Record<string, unknown>;
    deliverError: (errors: Record<string, string>) => void;
    deliverSuccess: () => void;
};

const inertia = vi.hoisted(() => ({
    calls: [] as SubmittedCall[],
    beforeListeners: [] as ((event: unknown) => boolean | void)[],
}));

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');

    function useForm(initial: Record<string, unknown>) {
        const [data, setDataState] = React.useState(initial);
        const [defaults, setDefaultsState] = React.useState(initial);
        const [errors, setErrors] = React.useState<Record<string, string>>({});
        const [processing, setProcessing] = React.useState(false);
        const transformRef = React.useRef<
            ((d: Record<string, unknown>) => Record<string, unknown>) | null
        >(null);

        function send(
            url: string,
            options?: {
                onError?: (errs: Record<string, unknown>) => void;
                onSuccess?: () => void;
            },
        ) {
            const payload = transformRef.current
                ? transformRef.current(data)
                : data;
            setProcessing(true);

            inertia.calls.push({
                url,
                payload,
                deliverError: (nextErrors) => {
                    setProcessing(false);
                    setErrors(nextErrors);
                    options?.onError?.(nextErrors);
                },
                deliverSuccess: () => {
                    setProcessing(false);
                    setDefaultsState(data);
                    setErrors({});
                    options?.onSuccess?.();
                },
            });
        }

        return {
            data,
            errors,
            processing,
            isDirty: JSON.stringify(data) !== JSON.stringify(defaults),
            setData: (
                keyOrUpdater: string | Record<string, unknown>,
                value?: unknown,
            ) => {
                if (typeof keyOrUpdater === 'string') {
                    setDataState((prev) => ({
                        ...prev,
                        [keyOrUpdater]: value,
                    }));
                } else {
                    setDataState(keyOrUpdater);
                }
            },
            clearErrors: (...fields: string[]) => {
                if (fields.length === 0) {
                    setErrors({});
                } else {
                    setErrors((prev) => {
                        const copy = { ...prev };
                        fields.forEach((f) => delete copy[f]);

                        return copy;
                    });
                }
            },
            transform: (
                cb: (d: Record<string, unknown>) => Record<string, unknown>,
            ) => {
                transformRef.current = cb;
            },
            post: send,
            put: send,
        };
    }

    return {
        Head: () => null,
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
            props: { auth: { user: { id: 1 } }, flash: {}, errors: {} },
        }),
        useForm,
        router: {
            on: (event: string, cb: (event: unknown) => boolean | void) => {
                if (event === 'before') {
                    inertia.beforeListeners.push(cb);
                }

                return () => {
                    inertia.beforeListeners = inertia.beforeListeners.filter(
                        (item) => item !== cb,
                    );
                };
            },
            visit: vi.fn(),
        },
    };
});

vi.mock('@/components/admin/rich-text-editor', () => ({
    RichTextEditor: ({
        value,
        onChange,
    }: {
        value: string;
        onChange: (val: string) => void;
    }) => (
        <textarea
            aria-label="Isi konten"
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
    ),
}));
vi.mock('@/components/admin/ai-suggest-button', () => ({
    AiSuggestButton: () => null,
}));
vi.mock('@/components/admin/page-preview-dialog', () => ({
    PagePreviewDialog: () => null,
}));
vi.mock('@/components/admin/revision-history-dialog', () => ({
    RevisionHistoryDialog: () => null,
}));
vi.mock('@/components/media/media-picker', () => ({
    MediaPicker: () => null,
}));

const languages = [
    { id: 1, code: 'id', name: 'Bahasa Indonesia' },
    { id: 2, code: 'en', name: 'English' },
    { id: 3, code: 'ar', name: 'Arabic' },
];

beforeEach(() => {
    inertia.calls = [];
    inertia.beforeListeners = [];
    window.localStorage.clear();

    if (typeof globalThis.ResizeObserver === 'undefined') {
        globalThis.ResizeObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        } as unknown as typeof ResizeObserver;
    }
});

describe('PageForm sparse optional language validation mapping', () => {
    it('bahasa tengah kosong & bahasa terakhir invalid: badge, auto-select, dan field error tetap akurat walau judul diedit saat request berjalan, lalu submit sukses tanpa terjemahan kosong', () => {
        const { container } = render(
            <PageForm
                page={null}
                languages={languages}
                canUseCodeMode={false}
                templateOptions={[{ key: 'default', label: 'Standar' }]}
            />,
        );

        // Isi ID (valid), lewati EN (kosong), isi AR (invalid >255), lalu kembali ke tab ID sebelum submit.
        fireEvent.change(container.querySelector('#page-title-1')!, {
            target: { value: 'Profil Pengadilan' },
        });
        fireEvent.click(screen.getByTestId('page-language-tab-ar'));
        fireEvent.change(container.querySelector('#page-title-3')!, {
            target: { value: 'A'.repeat(270) },
        });
        fireEvent.click(screen.getByTestId('page-language-tab-id'));

        fireEvent.submit(container.querySelector('form')!);
        expect(inertia.calls).toHaveLength(1);
        expect(inertia.calls[0]?.payload.translations).toEqual([
            expect.objectContaining({
                language_id: 1,
                title: 'Profil Pengadilan',
            }),
            expect.objectContaining({
                language_id: 3,
                title: 'A'.repeat(270),
            }),
        ]);

        // Selama request masih in-flight, pengguna mengetik judul EN sementara:
        // mapping respons request pertama TIDAK boleh bergeser ke EN.
        fireEvent.click(screen.getByTestId('page-language-tab-en'));
        fireEvent.change(container.querySelector('#page-title-2')!, {
            target: { value: 'Ketikan sementara saat request berjalan' },
        });

        act(() => {
            inertia.calls[0]?.deliverError({
                'translations.1.title':
                    'Judul Bahasa Arab maksimal 255 karakter.',
            });
        });

        // Auto-select melompat ke AR (bukan EN!), badge hanya di AR, dan pesan muncul di panel AR.
        const tabId = screen.getByTestId('page-language-tab-id');
        const tabEn = screen.getByTestId('page-language-tab-en');
        const tabAr = screen.getByTestId('page-language-tab-ar');

        expect(tabAr.getAttribute('aria-selected')).toBe('true');
        expect(tabAr.getAttribute('data-has-error')).toBe('true');
        expect(tabEn.getAttribute('data-has-error')).toBeNull();
        expect(tabId.getAttribute('data-has-error')).toBeNull();

        const panelAr = screen.getByTestId('page-language-panel-ar');
        const panelEn = screen.getByTestId('page-language-panel-en');
        expect(
            within(panelAr).getByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeDefined();
        expect(
            within(panelEn).queryByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeNull();

        // Kosongkan kembali EN (tetap opsional), perbaiki judul AR, lalu submit ulang -> hanya ID & AR terkirim.
        fireEvent.change(container.querySelector('#page-title-2')!, {
            target: { value: '' },
        });
        fireEvent.change(container.querySelector('#page-title-3')!, {
            target: { value: 'Profil Pengadilan Bahasa Arab' },
        });
        fireEvent.submit(container.querySelector('form')!);

        expect(inertia.calls).toHaveLength(2);
        expect(inertia.calls[1]?.payload.translations).toEqual([
            expect.objectContaining({
                language_id: 1,
                title: 'Profil Pengadilan',
            }),
            expect.objectContaining({
                language_id: 3,
                title: 'Profil Pengadilan Bahasa Arab',
            }),
        ]);
    });

    it('bahasa default kosong & bahasa opsional invalid: menandai default dan bahasa invalid tanpa mencuri error field milik bahasa opsional', () => {
        const { container } = render(
            <PageForm
                page={null}
                languages={languages}
                canUseCodeMode={false}
                templateOptions={[{ key: 'default', label: 'Standar' }]}
            />,
        );

        // ID kosong, EN kosong, hanya AR diisi invalid.
        fireEvent.click(screen.getByTestId('page-language-tab-ar'));
        fireEvent.change(container.querySelector('#page-title-3')!, {
            target: { value: 'A'.repeat(270) },
        });
        fireEvent.submit(container.querySelector('form')!);

        expect(inertia.calls).toHaveLength(1);
        expect(inertia.calls[0]?.payload.translations).toEqual([
            expect.objectContaining({ language_id: 3 }),
        ]);

        act(() => {
            inertia.calls[0]?.deliverError({
                translations: 'Bahasa default wajib diisi (judul).',
                'translations.0.title':
                    'Judul Bahasa Arab maksimal 255 karakter.',
            });
        });

        expect(
            screen
                .getByTestId('page-language-tab-id')
                .getAttribute('data-has-error'),
        ).toBe('true');
        expect(
            screen
                .getByTestId('page-language-tab-en')
                .getAttribute('data-has-error'),
        ).toBeNull();
        expect(
            screen
                .getByTestId('page-language-tab-ar')
                .getAttribute('data-has-error'),
        ).toBe('true');

        // Error global bahasa default tampil, dan panel ID tidak mencuri error `translations.0.title` milik AR.
        expect(
            screen.getByText('Bahasa default wajib diisi (judul).'),
        ).toBeDefined();
        expect(
            within(screen.getByTestId('page-language-panel-id')).queryByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeNull();
        expect(
            within(screen.getByTestId('page-language-panel-ar')).getByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeDefined();
    });
});
