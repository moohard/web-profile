import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HomepageManagerIndex from './index';

const inertia = vi.hoisted(() => ({
    errorsByUrl: {} as Record<string, Record<string, string>>,
    beforeListeners: [] as ((event: unknown) => boolean | void)[],
}));

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');

    function useForm(initial: Record<string, unknown>) {
        const [data, setDataState] = React.useState(initial);
        const [defaults, setDefaultsState] = React.useState(initial);
        const [errors, setErrors] = React.useState<Record<string, string>>({});
        const transformRef = React.useRef<
            ((data: Record<string, unknown>) => Record<string, unknown>) | null
        >(null);

        return {
            data,
            errors,
            processing: false,
            isDirty: JSON.stringify(data) !== JSON.stringify(defaults),
            setData: (key: string, value: unknown) =>
                setDataState((prev) => ({ ...prev, [key]: value })),
            transform: (
                cb: (data: Record<string, unknown>) => Record<string, unknown>,
            ) => {
                transformRef.current = cb;
            },
            patch: (url: string, options?: { onSuccess?: () => void }) => {
                if (transformRef.current) {
                    transformRef.current(data);
                }

                const nextErrors = inertia.errorsByUrl[url];

                if (nextErrors && Object.keys(nextErrors).length > 0) {
                    setErrors(nextErrors);
                } else {
                    setDefaultsState(data);
                    setErrors({});
                    options?.onSuccess?.();
                }
            },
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

vi.mock('@/components/media/media-picker', () => ({
    MediaPicker: () => <button type="button">Pilih Media</button>,
}));
vi.mock('@/routes/admin', () => ({
    dashboard: () => ({ url: '/admin' }),
}));
vi.mock('@/routes/admin/homepage', () => ({
    index: () => ({ url: '/admin/homepage' }),
    updateSection: {
        url: (section: string) => `/admin/homepage/${section}`,
    },
}));

const languages = [
    { id: 1, code: 'id', name: 'Bahasa Indonesia' },
    { id: 2, code: 'en', name: 'English' },
];

const sections = [
    {
        key: 'hero',
        order: 1,
        title: 'Hero Utama & Slide Banner',
        summary: '2 slide aktif',
        manageUrl: '/admin/banners',
        manageLabel: 'Kelola Slide Banner',
    },
    {
        key: 'stats',
        order: 6,
        title: 'Statistik Perkara & Kinerja',
        summary: 'Perkara masuk 100',
        manageUrl: null,
        manageLabel: null,
    },
    {
        key: 'hours_agenda',
        order: 8,
        title: 'Jam Pelayanan & Agenda Kegiatan',
        summary: 'Jadwal operasional',
        manageUrl: null,
        manageLabel: null,
    },
];

function renderHomepage(
    overrideServiceHours?: Record<
        number,
        {
            label: string;
            hours: string;
            note: string | null;
            closed: boolean;
        }[]
    >,
) {
    return render(
        <HomepageManagerIndex
            sections={sections}
            languages={languages}
            site={{
                hero_enabled: true,
                hero_media_type: 'image',
                hero_media_path: '/storage/hero-awal.jpg',
                hero_cta_link: '/layanan',
                stats_perkara_masuk: 100,
                stats_perkara_putus: 90,
                stats_sidang_hari_ini: 5,
                stats_kunjungan: 2500,
                survey_skm: 3.9,
                survey_spak: 95,
                survey_spkp: 94,
                survey_respondents: 200,
                survey_period: '2026',
                survey_url: null,
                direktori_putusan_url: null,
            }}
            translations={{
                hero_heading: {
                    1: 'Selamat Datang di PA Penajam',
                    2: 'Welcome to PA Penajam',
                },
                hero_subheading: {
                    1: 'Melayani dengan integritas',
                    2: 'Serving with integrity',
                },
                hero_cta_text: { 1: 'Lihat Layanan', 2: 'View Services' },
                announcement_ticker: { 1: '', 2: '' },
                marquee_items: { 1: [], 2: [] },
                service_hours: overrideServiceHours ?? {
                    1: [],
                    2: [
                        {
                            label: '',
                            hours: '08.00 - 16.30',
                            note: null,
                            closed: false,
                        },
                    ],
                },
                service_hours_note: { 1: '', 2: '' },
                homepage_section_texts: {
                    stats: {
                        1: {
                            eyebrow: 'KINERJA',
                            title: 'Statistik Perkara',
                            subtitle: 'Rekapitulasi tahun berjalan',
                        },
                        2: {
                            eyebrow: 'PERFORMANCE',
                            title: 'Case Statistics',
                            subtitle: 'Current year summary',
                        },
                    },
                },
                direktori_putusan_title: { 1: '', 2: '' },
                direktori_putusan_description: { 1: '', 2: '' },
                direktori_putusan_cta: { 1: '', 2: '' },
            }}
        />,
    );
}

beforeEach(() => {
    inertia.errorsByUrl = {};
    inertia.beforeListeners = [];

    if (typeof globalThis.ResizeObserver === 'undefined') {
        globalThis.ResizeObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        } as unknown as typeof ResizeObserver;
    }
});

describe('HomepageManagerIndex preview, per-language errors, & keyboard navigation', () => {
    it('menampilkan pratinjau langsung Hero & judul section yang mengikuti bahasa aktif serta perubahan input', () => {
        renderHomepage();

        const heroPreview = screen.getByTestId('homepage-hero-preview');
        expect(
            within(heroPreview).getByText('Selamat Datang di PA Penajam'),
        ).toBeDefined();
        expect(
            within(heroPreview).getByText('Melayani dengan integritas'),
        ).toBeDefined();
        expect(within(heroPreview).getByText('Lihat Layanan')).toBeDefined();

        const statsPreview = screen.getByTestId(
            'section-heading-preview-stats',
        );
        expect(
            within(statsPreview).getByText('Statistik Perkara'),
        ).toBeDefined();

        // Navigasi keyboard ArrowRight pada tab bahasa beranda memindahkan bahasa ke EN + memperbarui pratinjau.
        const tabId = screen.getByTestId('homepage-language-tab-id');
        const tabEn = screen.getByTestId('homepage-language-tab-en');
        expect(tabId.getAttribute('role')).toBe('tab');
        expect(tabId.getAttribute('aria-selected')).toBe('true');

        tabId.focus();
        fireEvent.keyDown(tabId, { key: 'ArrowRight' });

        expect(tabEn.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabEn);
        expect(
            within(heroPreview).getByText('Welcome to PA Penajam'),
        ).toBeDefined();
        expect(within(statsPreview).getByText('Case Statistics')).toBeDefined();
    });

    it('menampilkan badge error pada tab bahasa nonaktif dan merender pesan validasi per bahasa di field terkait', () => {
        inertia.errorsByUrl['/admin/homepage/hero'] = {
            'hero_heading.1.value':
                'Judul hero Bahasa Inggris maksimal 160 karakter.',
        };
        inertia.errorsByUrl['/admin/homepage/hours_agenda'] = {
            'service_hours.1.rows.0.label':
                'Nama hari pelayanan Bahasa Inggris wajib diisi.',
        };

        renderHomepage();

        // Submit Hero & Jam Pelayanan saat masih berada di tab Bahasa Indonesia (index 0).
        const heroForm = screen
            .getByTestId('save-homepage-hero')
            .closest('form');
        expect(heroForm).not.toBeNull();
        fireEvent.submit(heroForm!);

        const hoursCard = screen.getByTestId('homepage-section-hours_agenda');
        const hoursForm = hoursCard.querySelector('form');
        expect(hoursForm).not.toBeNull();
        fireEvent.submit(hoursForm!);

        // Tab EN (index 1) menampilkan indikator error sehingga admin tahu bahasa mana yang bermasalah.
        expect(screen.getByTestId('homepage-lang-error-en')).toBeDefined();
        expect(screen.queryByTestId('homepage-lang-error-id')).toBeNull();

        // Pindah ke tab EN: kedua pesan error tampil tepat di field masing-masing.
        fireEvent.click(screen.getByTestId('homepage-language-tab-en'));
        expect(
            screen.getByText(
                'Judul hero Bahasa Inggris maksimal 160 karakter.',
            ),
        ).toBeDefined();
        expect(
            screen.getByText('Nama hari pelayanan Bahasa Inggris wajib diisi.'),
        ).toBeDefined();
    });

    it('membatasi baris jam pelayanan maksimal 14, menampilkan error grup service_hours.{idx}.rows pada 15 baris, lalu berhasil disimpan setelah dihapus menjadi 14', () => {
        const fifteenRows = Array.from({ length: 15 }, (_, idx) => ({
            label: `Hari ke-${idx + 1}`,
            hours: '08.00 - 16.00',
            note: null,
            closed: false,
        }));

        inertia.errorsByUrl['/admin/homepage/hours_agenda'] = {
            'service_hours.0.rows':
                'Jadwal jam pelayanan maksimal 14 baris per bahasa.',
        };

        renderHomepage({ 1: fifteenRows, 2: [] });

        const hoursCard = screen.getByTestId('homepage-section-hours_agenda');
        const addButton = within(hoursCard).getByRole('button', {
            name: /Tambah baris hari/i,
        }) as HTMLButtonElement;

        // Pada 15 baris (>= 14), tombol tambah nonaktif dan keterangan batas terlihat.
        expect(addButton.disabled).toBe(true);
        expect(within(hoursCard).getByText(/15\/14/)).toBeDefined();

        // Submit gagal dengan 15 baris: pesan error grup `.rows` tampil jelas.
        fireEvent.submit(hoursCard.querySelector('form')!);
        expect(
            within(hoursCard).getByText(
                'Jadwal jam pelayanan maksimal 14 baris per bahasa.',
            ),
        ).toBeDefined();
        expect(screen.getByTestId('homepage-lang-error-id')).toBeDefined();

        // Hapus 1 baris menjadi 14/14, lalu simpan ulang -> berhasil dan error hilang.
        const deleteButtons = within(hoursCard).getAllByRole('button', {
            name: 'Hapus baris hari',
        });
        fireEvent.click(deleteButtons[14]!);
        expect(within(hoursCard).getByText(/14\/14/)).toBeDefined();
        expect(addButton.disabled).toBe(true);

        inertia.errorsByUrl['/admin/homepage/hours_agenda'] = {};
        fireEvent.submit(hoursCard.querySelector('form')!);
        expect(
            within(hoursCard).queryByText(
                'Jadwal jam pelayanan maksimal 14 baris per bahasa.',
            ),
        ).toBeNull();

        // Hapus 1 baris lagi (13/14) -> tombol Tambah aktif kembali hingga batas 14.
        const remainingDeletes = within(hoursCard).getAllByRole('button', {
            name: 'Hapus baris hari',
        });
        fireEvent.click(remainingDeletes[12]!);
        expect(addButton.disabled).toBe(false);
        fireEvent.click(addButton);
        expect(within(hoursCard).getByText(/14\/14/)).toBeDefined();
        expect(addButton.disabled).toBe(true);
    });

    it('menampilkan fallback ringkasan error section untuk key tak terpetakan, placeholder video pada ringkasan preview Hero, dan hubungan aria-controls/tabpanel', () => {
        inertia.errorsByUrl['/admin/homepage/hero'] = {
            hero_media_type: 'Tipe media latar tidak didukung.',
        };

        renderHomepage();

        // Hubungan semantik tab bahasa -> panel daftar bagian beranda.
        const tabId = screen.getByTestId('homepage-language-tab-id');
        const panel = document.getElementById('homepage-sections-panel');
        expect(tabId.getAttribute('aria-controls')).toBe(
            'homepage-sections-panel',
        );
        expect(panel?.getAttribute('role')).toBe('tabpanel');
        expect(panel?.getAttribute('aria-labelledby')).toBe(tabId.id);

        // Fallback error section untuk key yang tidak punya InputError spesifik.
        const heroCard = screen.getByTestId('homepage-section-hero');
        fireEvent.submit(heroCard.querySelector('form')!);
        expect(
            within(heroCard).getByText('Tipe media latar tidak didukung.'),
        ).toBeDefined();

        // Ubah jenis media ke video: placeholder video yang jelas tampil di ringkasan pratinjau.
        fireEvent.change(heroCard.querySelector('#hp-hero-media-type')!, {
            target: { value: 'video' },
        });
        expect(
            screen.getByTestId('homepage-hero-video-placeholder'),
        ).toBeDefined();

        // Key error baru di bawah `rows.*` atau baris yang sudah dihapus tetap tertangkap SectionUnmappedErrors.
        inertia.errorsByUrl['/admin/homepage/hours_agenda'] = {
            'service_hours.0.rows.0.timezone':
                'Format zona waktu baris pertama tidak valid.',
            'service_hours.0.rows.3.label':
                'Error pada baris ke-4 yang sudah dihapus.',
        };
        const hoursCard = screen.getByTestId('homepage-section-hours_agenda');
        fireEvent.click(
            within(hoursCard).getByRole('button', {
                name: /Tambah baris hari/i,
            }),
        );
        fireEvent.submit(hoursCard.querySelector('form')!);

        expect(
            within(hoursCard).getByText(
                'Format zona waktu baris pertama tidak valid.',
            ),
        ).toBeDefined();
        expect(
            within(hoursCard).getByText(
                'Error pada baris ke-4 yang sudah dihapus.',
            ),
        ).toBeDefined();
    });
});
