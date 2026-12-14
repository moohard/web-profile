import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
    HomepageTranslations,
    SeoSettings,
    SiteSettings,
    WhatsappSettings,
} from '@/components/admin/settings/types';
import SiteSettingsIndex from './index';

/**
 * Mock Inertia useForm yang meniru perilaku baseline aslinya secara
 * pesimistis: submit sukses memajukan defaults ke SELURUH data form dan
 * membersihkan semua error. Perbaikan partial-save tidak boleh bergantung
 * pada form.isDirty/form.errors mentah — tes ini membuktikannya.
 */
const inertia = vi.hoisted(() => ({
    patchCalls: [] as {
        url: string;
        payload: Record<string, unknown>;
    }[],
    outcome: { type: 'success' } as
        { type: 'success' } | { type: 'error'; errors: Record<string, string> },
    beforeListeners: [] as ((event: unknown) => boolean | void)[],
}));

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');

    function useForm(initial: Record<string, unknown>) {
        const [data, setDataState] = React.useState(initial);
        const [defaults, setDefaultsState] = React.useState(initial);
        const [errors, setErrors] = React.useState<Record<string, string>>({});
        const [processing] = React.useState(false);
        const transformRef = React.useRef<
            ((data: Record<string, unknown>) => Record<string, unknown>) | null
        >(null);

        return {
            data,
            errors,
            processing,
            isDirty: JSON.stringify(data) !== JSON.stringify(defaults),
            setData: (key: string, value: unknown) =>
                setDataState((previous) => ({ ...previous, [key]: value })),
            transform: (
                callback: (
                    data: Record<string, unknown>,
                ) => Record<string, unknown>,
            ) => {
                transformRef.current = callback;
            },
            setDefaults: (partial?: Record<string, unknown>) =>
                setDefaultsState((previous) =>
                    partial ? { ...previous, ...partial } : data,
                ),
            setError: (next: Record<string, string>) =>
                setErrors((previous) => ({ ...previous, ...next })),
            clearErrors: () => setErrors({}),
            patch: (
                url: string,
                options: {
                    onSuccess?: () => void;
                    onError?: (errors: Record<string, string>) => void;
                },
            ) => {
                const payload = transformRef.current
                    ? transformRef.current(data)
                    : data;
                inertia.patchCalls.push({ url, payload });

                if (inertia.outcome.type === 'success') {
                    // Perilaku baseline Inertia: seluruh defaults maju dan
                    // seluruh error dibersihkan, walau hanya subset terkirim.
                    setDefaultsState(data);
                    setErrors({});
                    options.onSuccess?.();
                } else {
                    setErrors(inertia.outcome.errors);
                    options.onError?.(inertia.outcome.errors);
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
            on: (
                event: string,
                callback: (event: unknown) => boolean | void,
            ) => {
                if (event === 'before') {
                    inertia.beforeListeners.push(callback);
                }

                return () => {
                    inertia.beforeListeners = inertia.beforeListeners.filter(
                        (item) => item !== callback,
                    );
                };
            },
            visit: vi.fn(),
        },
    };
});

type MockCardForm = {
    data: Record<string, string | null>;
    errors: Record<string, string | undefined>;
    setData: (key: string, value: string) => void;
};

// Mock kartu ditulis inline di factory vi.mock (hoisted) agar tidak
// mengacu variabel modul yang belum terinisialisasi saat impor halaman.
vi.mock('@/components/admin/settings/general-card', () => ({
    GeneralCard: ({ form }: { form: MockCardForm }) => (
        <div>
            <label htmlFor="mock-site_name">Nama situs</label>
            <input
                id="mock-site_name"
                value={form.data.site_name ?? ''}
                onChange={(event) =>
                    form.setData('site_name', event.target.value)
                }
            />
            {form.errors.site_name && <p>{form.errors.site_name}</p>}
        </div>
    ),
}));
vi.mock('@/components/admin/settings/footer-card', () => ({
    FooterCard: () => null,
}));
vi.mock('@/components/admin/settings/contact-card', () => ({
    ContactCard: ({ form }: { form: MockCardForm }) => (
        <div>
            <label htmlFor="mock-phone">Telepon</label>
            <input
                id="mock-phone"
                value={form.data.phone ?? ''}
                onChange={(event) => form.setData('phone', event.target.value)}
            />
            {form.errors.phone && <p>{form.errors.phone}</p>}
        </div>
    ),
}));
vi.mock('@/components/admin/settings/whatsapp-card', () => ({
    WhatsappCard: () => null,
}));
vi.mock('@/components/admin/settings/seo-card', () => ({
    SeoCard: ({ form }: { form: MockCardForm }) => (
        <div>
            <label htmlFor="mock-default_meta_title">Judul meta</label>
            <input
                id="mock-default_meta_title"
                value={form.data.default_meta_title ?? ''}
                onChange={(event) =>
                    form.setData('default_meta_title', event.target.value)
                }
            />
            {form.errors.default_meta_title && (
                <p>{form.errors.default_meta_title}</p>
            )}
        </div>
    ),
}));
vi.mock('@/components/admin/settings/retention-card', () => ({
    RetentionCard: () => null,
}));

vi.mock('@/routes/admin', () => ({
    dashboard: () => ({ url: '/admin' }),
}));
vi.mock('@/routes/admin/activity-log', () => ({
    default: { index: { url: () => '/admin/activity-log' } },
}));
vi.mock('@/routes/admin/ai-assistant', () => ({
    default: { index: { url: () => '/admin/ai-assistant' } },
}));
vi.mock('@/routes/admin/backups', () => ({
    default: { index: { url: () => '/admin/backups' } },
}));
vi.mock('@/routes/admin/homepage', () => ({
    default: { index: { url: () => '/admin/homepage' } },
}));
vi.mock('@/routes/admin/settings', () => ({
    updateSection: { url: (section: string) => `/admin/settings/${section}` },
}));
vi.mock('@/routes/admin/settings/languages', () => ({
    default: { index: { url: () => '/admin/settings/languages' } },
}));

const site: SiteSettings = {
    site_name: 'Pengadilan Contoh',
    logo_path: null,
    favicon_path: null,
    address: null,
    phone: '021-000',
    email: null,
    social_links: {},
    maps_embed: null,
    contact_notification_email: null,
    hero_enabled: false,
    hero_media_type: 'image',
    hero_media_path: null,
    hero_cta_link: null,
    stats_perkara_masuk: 0,
    stats_perkara_putus: 0,
    stats_sidang_hari_ini: 0,
    stats_kunjungan: 0,
    survey_skm: 0,
    survey_spak: 0,
    survey_spkp: 0,
    survey_respondents: 0,
    survey_period: null,
    survey_url: null,
    direktori_putusan_url: null,
    ecourt_url: null,
    retention_contact_months: 12,
    retention_rating_months: 12,
};

const seo: SeoSettings = {
    default_meta_title: 'Judul awal',
    default_meta_description: null,
    og_default_image_path: null,
    default_og_type: 'website',
};

const whatsapp: WhatsappSettings = {
    number: '',
    enabled: false,
    default_message: '',
};

const scalar = { 1: '' };
const translations: HomepageTranslations = {
    hero_heading: scalar,
    hero_subheading: scalar,
    hero_cta_text: scalar,
    announcement_ticker: scalar,
    service_hours: { 1: [] },
    service_hours_note: scalar,
    marquee_items: { 1: [] },
    homepage_section_texts: { 1: [] },
    direktori_putusan_title: scalar,
    direktori_putusan_description: scalar,
    direktori_putusan_cta: scalar,
    footer_cta_eyebrow: scalar,
    footer_cta_title: scalar,
    footer_cta_subtitle: scalar,
    footer_cta_ecourt: scalar,
    footer_cta_complaint: scalar,
};

function renderSettings(
    props: {
        initialTab?: string;
        canAccessSystem?: boolean;
    } = {},
) {
    return render(
        <SiteSettingsIndex
            site={site}
            seo={seo}
            footerText={[{ language_id: 1, value: 'Footer awal' }]}
            whatsapp={whatsapp}
            languages={[{ id: 1, code: 'id', name: 'Indonesia' }]}
            translations={translations}
            {...props}
        />,
    );
}

function switchTab(tab: string) {
    fireEvent.click(screen.getByTestId(`settings-tab-${tab}`));
}

function saveSection(testId: string) {
    const button = screen.getByTestId(testId);
    const form = button.closest('form');

    if (form === null) {
        throw new Error(`Tombol ${testId} tidak berada di dalam form`);
    }

    fireEvent.submit(form);
}

function triggerLeaveAttempt(): boolean {
    let prevented = false;
    const event = {
        detail: {
            visit: {
                url: new URL('http://localhost/admin/media'),
                method: 'get',
                prefetch: false,
            },
        },
        preventDefault: () => {
            prevented = true;
        },
    };

    act(() => {
        inertia.beforeListeners.forEach((listener) => listener(event));
    });

    return prevented;
}

beforeEach(() => {
    inertia.patchCalls = [];
    inertia.outcome = { type: 'success' };
    inertia.beforeListeners = [];
    window.history.replaceState({}, '', '/admin/website-settings');
});

describe('SiteSettingsIndex partial save per section', () => {
    it('edit tab A -> simpan tab B -> A tetap dirty & guard muncul -> simpan A -> keduanya persist', () => {
        renderSettings();

        // Edit identitas (tab A), belum disimpan.
        fireEvent.change(screen.getByLabelText('Nama situs'), {
            target: { value: 'Nama hasil edit' },
        });
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();

        // Pindah ke SEO (tab B): edit A tidak hilang, indikator per tab akurat.
        switchTab('seo');
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();
        expect(screen.queryByTestId('settings-tab-dirty-seo')).toBeNull();

        fireEvent.change(screen.getByLabelText('Judul meta'), {
            target: { value: 'Judul meta baru' },
        });
        expect(screen.getByTestId('settings-tab-dirty-seo')).toBeDefined();

        // Simpan B saja: payload hanya field SEO, A tetap dirty.
        saveSection('save-settings-seo');
        expect(inertia.patchCalls).toHaveLength(1);
        expect(inertia.patchCalls[0]?.url).toBe('/admin/settings/seo');
        expect(inertia.patchCalls[0]?.payload).toEqual(
            expect.objectContaining({ default_meta_title: 'Judul meta baru' }),
        );
        expect(inertia.patchCalls[0]?.payload).not.toHaveProperty('site_name');
        expect(screen.queryByTestId('settings-tab-dirty-seo')).toBeNull();
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();

        // Guard keluar tetap muncul karena edit A belum tersimpan.
        expect(triggerLeaveAttempt()).toBe(true);
        expect(screen.getByTestId('unsaved-changes-dialog')).toBeDefined();
        expect(screen.getByText(/bisa hilang/i)).toBeDefined();
        fireEvent.click(screen.getByTestId('unsaved-stay-button'));

        // Kembali ke A: nilai edit utuh, lalu simpan A.
        switchTab('identity');
        expect(
            (screen.getByLabelText('Nama situs') as HTMLInputElement).value,
        ).toBe('Nama hasil edit');
        saveSection('save-settings-identity');
        expect(inertia.patchCalls).toHaveLength(2);
        expect(inertia.patchCalls[1]?.payload).toEqual(
            expect.objectContaining({ site_name: 'Nama hasil edit' }),
        );
        expect(screen.queryByTestId('settings-tab-dirty-identity')).toBeNull();

        // Keduanya persist: tak ada tab dirty dan guard tak lagi mencegat.
        switchTab('seo');
        expect(
            (screen.getByLabelText('Judul meta') as HTMLInputElement).value,
        ).toBe('Judul meta baru');
        expect(triggerLeaveAttempt()).toBe(false);
    });

    it('error validasi per tab tampil di tab terkait dan tidak membersihkan dirty/error tab lain', () => {
        renderSettings();

        // Edit + simpan identitas dengan error validasi.
        fireEvent.change(screen.getByLabelText('Nama situs'), {
            target: { value: '' },
        });
        inertia.outcome = {
            type: 'error',
            errors: { site_name: 'Nama situs wajib diisi.' },
        };
        saveSection('save-settings-identity');
        expect(screen.getByText('Nama situs wajib diisi.')).toBeDefined();
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();

        // Simpan SEO sukses tidak boleh menghapus error/dirty identitas.
        inertia.outcome = { type: 'success' };
        switchTab('seo');
        fireEvent.change(screen.getByLabelText('Judul meta'), {
            target: { value: 'Judul meta sah' },
        });
        saveSection('save-settings-seo');
        expect(screen.queryByTestId('settings-tab-dirty-seo')).toBeNull();
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();

        switchTab('identity');
        expect(screen.getByText('Nama situs wajib diisi.')).toBeDefined();

        // Sebaliknya: error SEO bertahan saat identitas kemudian tersimpan.
        switchTab('seo');
        fireEvent.change(screen.getByLabelText('Judul meta'), {
            target: { value: '' },
        });
        inertia.outcome = {
            type: 'error',
            errors: { default_meta_title: 'Judul meta wajib diisi.' },
        };
        saveSection('save-settings-seo');
        expect(screen.getByText('Judul meta wajib diisi.')).toBeDefined();
        expect(screen.getByTestId('settings-tab-dirty-seo')).toBeDefined();
        // Error identitas yang lama juga tidak terhapus oleh kegagalan SEO.
        expect(screen.getByTestId('settings-tab-dirty-identity')).toBeDefined();

        inertia.outcome = { type: 'success' };
        switchTab('identity');
        expect(screen.getByText('Nama situs wajib diisi.')).toBeDefined();
        fireEvent.change(screen.getByLabelText('Nama situs'), {
            target: { value: 'Nama sah' },
        });
        saveSection('save-settings-identity');
        expect(screen.queryByTestId('settings-tab-dirty-identity')).toBeNull();
        expect(screen.queryByText('Nama situs wajib diisi.')).toBeNull();
        expect(screen.getByTestId('settings-tab-dirty-seo')).toBeDefined();

        switchTab('seo');
        expect(screen.getByText('Judul meta wajib diisi.')).toBeDefined();
    });

    it('mendukung navigasi keyboard ArrowRight, ArrowLeft, Home, End dan roving tabIndex pada tab kategori pengaturan', () => {
        renderSettings();

        const tabIdentity = screen.getByTestId('settings-tab-identity');
        const tabContact = screen.getByTestId('settings-tab-contact');
        const tabSystem = screen.getByTestId('settings-tab-system');

        expect(tabIdentity.tabIndex).toBe(0);
        expect(tabContact.tabIndex).toBe(-1);

        tabIdentity.focus();
        fireEvent.keyDown(tabIdentity, { key: 'ArrowRight' });
        expect(tabContact.getAttribute('aria-selected')).toBe('true');
        expect(tabContact.tabIndex).toBe(0);
        expect(document.activeElement).toBe(tabContact);

        fireEvent.keyDown(tabContact, { key: 'End' });
        expect(tabSystem.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabSystem);

        fireEvent.keyDown(tabSystem, { key: 'Home' });
        expect(tabIdentity.getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabIdentity);

        // Hubungan semantik tab -> tabpanel pada SELURUH kategori pengaturan (aktif maupun nonaktif).
        const allTabKeys = [
            'identity',
            'contact',
            'seo',
            'languages',
            'ai',
            'system',
        ];

        for (const key of allTabKeys) {
            const tabEl = screen.getByTestId(`settings-tab-${key}`);
            const panelId = tabEl.getAttribute('aria-controls');
            expect(panelId).toBe(`settings-panel-${key}`);
            const panelEl = panelId ? document.getElementById(panelId) : null;
            expect(panelEl).not.toBeNull();
            expect(panelEl?.getAttribute('role')).toBe('tabpanel');
            expect(panelEl?.getAttribute('aria-labelledby')).toBe(tabEl.id);
            expect(panelEl?.hidden).toBe(key !== 'identity');
        }
    });

    it('menyinkronkan activeTab saat prop initialTab berubah melalui navigasi Inertia pada halaman yang sudah termuat', () => {
        const { rerender } = renderSettings({ initialTab: 'identity' });

        expect(
            screen
                .getByTestId('settings-tab-identity')
                .getAttribute('aria-selected'),
        ).toBe('true');
        expect(document.getElementById('settings-panel-identity')?.hidden).toBe(
            false,
        );
        expect(document.getElementById('settings-panel-contact')?.hidden).toBe(
            true,
        );

        // Navigasi Inertia ke /admin/website-settings?tab=contact memperbarui initialTab tanpa reload penuh.
        rerender(
            <SiteSettingsIndex
                site={site}
                seo={seo}
                footerText={[{ language_id: 1, value: 'Footer awal' }]}
                whatsapp={whatsapp}
                languages={[{ id: 1, code: 'id', name: 'Indonesia' }]}
                translations={translations}
                initialTab="contact"
            />,
        );

        expect(
            screen
                .getByTestId('settings-tab-contact')
                .getAttribute('aria-selected'),
        ).toBe('true');
        expect(document.getElementById('settings-panel-contact')?.hidden).toBe(
            false,
        );
        expect(document.getElementById('settings-panel-identity')?.hidden).toBe(
            true,
        );

        // Navigasi Inertia berikutnya ke /admin/settings?tab=seo ikut mengaktifkan panel SEO.
        rerender(
            <SiteSettingsIndex
                site={site}
                seo={seo}
                footerText={[{ language_id: 1, value: 'Footer awal' }]}
                whatsapp={whatsapp}
                languages={[{ id: 1, code: 'id', name: 'Indonesia' }]}
                translations={translations}
                initialTab="seo"
            />,
        );

        expect(
            screen
                .getByTestId('settings-tab-seo')
                .getAttribute('aria-selected'),
        ).toBe('true');
        expect(document.getElementById('settings-panel-seo')?.hidden).toBe(
            false,
        );
        expect(document.getElementById('settings-panel-contact')?.hidden).toBe(
            true,
        );

        // Mengabaikan initialTab yang tidak diizinkan ketika canAccessSystem=false.
        rerender(
            <SiteSettingsIndex
                site={site}
                seo={seo}
                footerText={[{ language_id: 1, value: 'Footer awal' }]}
                whatsapp={whatsapp}
                languages={[{ id: 1, code: 'id', name: 'Indonesia' }]}
                translations={translations}
                canAccessSystem={false}
                initialTab="contact"
            />,
        );
        rerender(
            <SiteSettingsIndex
                site={site}
                seo={seo}
                footerText={[{ language_id: 1, value: 'Footer awal' }]}
                whatsapp={whatsapp}
                languages={[{ id: 1, code: 'id', name: 'Indonesia' }]}
                translations={translations}
                canAccessSystem={false}
                initialTab="seo"
            />,
        );

        expect(
            screen
                .getByTestId('settings-tab-contact')
                .getAttribute('aria-selected'),
        ).toBe('true');
        expect(document.getElementById('settings-panel-contact')?.hidden).toBe(
            false,
        );
    });
});
