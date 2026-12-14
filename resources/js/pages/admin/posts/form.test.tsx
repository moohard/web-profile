import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PostForm from './form';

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

    function useHttp(initial: Record<string, unknown>) {
        const [data, setDataState] = React.useState(initial);

        return {
            data,
            processing: false,
            errors: {},
            setData: (key: string, value: unknown) =>
                setDataState((prev) => ({ ...prev, [key]: value })),
            reset: () => setDataState(initial),
            post: () => Promise.resolve(),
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
        useHttp,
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
vi.mock('@/components/admin/post-preview-dialog', () => ({
    PostPreviewDialog: () => null,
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

describe('PostForm sparse optional language validation mapping', () => {
    it('bahasa tengah kosong & bahasa terakhir invalid: memetakan badge, auto-select, field error, dan publish box ke bahasa AR yang benar walau judul diedit saat request berjalan', () => {
        const { container } = render(
            <PostForm
                post={null}
                languages={languages}
                contentTypes={[
                    {
                        id: 1,
                        slug: 'berita',
                        name: 'Berita',
                        writing_style_id: null,
                    },
                ]}
                categories={[]}
                tags={[]}
            />,
        );

        // Isi ID (valid), biarkan EN kosong, isi AR dengan judul invalid, kembali ke tab ID.
        fireEvent.change(container.querySelector('#post-title-1')!, {
            target: { value: 'Berita Sidang Keliling' },
        });
        fireEvent.click(screen.getByTestId('post-language-tab-ar'));
        fireEvent.change(container.querySelector('#post-title-3')!, {
            target: { value: 'B'.repeat(270) },
        });
        fireEvent.click(screen.getByTestId('post-language-tab-id'));

        fireEvent.submit(container.querySelector('form')!);
        expect(inertia.calls).toHaveLength(1);
        expect(inertia.calls[0]?.payload.translations).toEqual([
            expect.objectContaining({
                language_id: 1,
                title: 'Berita Sidang Keliling',
            }),
            expect.objectContaining({
                language_id: 3,
                title: 'B'.repeat(270),
            }),
        ]);

        // Edit judul EN selama request berjalan: mapping respons request 1 tetap untuk [1, 3].
        fireEvent.click(screen.getByTestId('post-language-tab-en'));
        fireEvent.change(container.querySelector('#post-title-2')!, {
            target: { value: 'Sementara diketik saat in-flight' },
        });

        act(() => {
            inertia.calls[0]?.deliverError({
                'translations.1.title':
                    'Judul Bahasa Arab maksimal 255 karakter.',
                'translations.1.published_at':
                    'Format tanggal terbit Bahasa Arab tidak valid.',
            });
        });

        const tabId = screen.getByTestId('post-language-tab-id');
        const tabEn = screen.getByTestId('post-language-tab-en');
        const tabAr = screen.getByTestId('post-language-tab-ar');

        expect(tabAr.getAttribute('aria-selected')).toBe('true');
        expect(tabAr.getAttribute('data-has-error')).toBe('true');
        expect(tabEn.getAttribute('data-has-error')).toBeNull();
        expect(tabId.getAttribute('data-has-error')).toBeNull();

        const panelAr = screen.getByTestId('post-language-panel-ar');
        const panelEn = screen.getByTestId('post-language-panel-en');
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

        // PublishBox juga membaca error `translations.1.published_at` untuk tab AR aktif.
        expect(
            screen.getByText('Format tanggal terbit Bahasa Arab tidak valid.'),
        ).toBeDefined();

        // Kosongkan kembali EN, perbaiki AR, submit ulang -> sukses tanpa membuat terjemahan EN kosong.
        fireEvent.change(container.querySelector('#post-title-2')!, {
            target: { value: '' },
        });
        fireEvent.change(container.querySelector('#post-title-3')!, {
            target: { value: 'Berita Bahasa Arab Sah' },
        });
        fireEvent.submit(container.querySelector('form')!);

        expect(inertia.calls).toHaveLength(2);
        expect(inertia.calls[1]?.payload.translations).toEqual([
            expect.objectContaining({
                language_id: 1,
                title: 'Berita Sidang Keliling',
            }),
            expect.objectContaining({
                language_id: 3,
                title: 'Berita Bahasa Arab Sah',
            }),
        ]);
    });

    it('bahasa default kosong & bahasa opsional invalid: tidak mencuri error field milik bahasa opsional', () => {
        const { container } = render(
            <PostForm
                post={null}
                languages={languages}
                contentTypes={[
                    {
                        id: 1,
                        slug: 'berita',
                        name: 'Berita',
                        writing_style_id: null,
                    },
                ]}
                categories={[]}
                tags={[]}
            />,
        );

        fireEvent.click(screen.getByTestId('post-language-tab-ar'));
        fireEvent.change(container.querySelector('#post-title-3')!, {
            target: { value: 'B'.repeat(270) },
        });
        fireEvent.submit(container.querySelector('form')!);

        act(() => {
            inertia.calls[0]?.deliverError({
                translations: 'Bahasa default wajib diisi (judul).',
                'translations.0.title':
                    'Judul Bahasa Arab maksimal 255 karakter.',
            });
        });

        expect(
            screen
                .getByTestId('post-language-tab-id')
                .getAttribute('data-has-error'),
        ).toBe('true');
        expect(
            screen
                .getByTestId('post-language-tab-en')
                .getAttribute('data-has-error'),
        ).toBeNull();
        expect(
            screen
                .getByTestId('post-language-tab-ar')
                .getAttribute('data-has-error'),
        ).toBe('true');
        expect(
            within(screen.getByTestId('post-language-panel-id')).queryByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeNull();
        expect(
            within(screen.getByTestId('post-language-panel-ar')).getByText(
                'Judul Bahasa Arab maksimal 255 karakter.',
            ),
        ).toBeDefined();
    });
});
