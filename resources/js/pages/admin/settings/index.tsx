import { Head, Link, useForm } from '@inertiajs/react';
import { ExternalLink, Home, Languages, Save, Sparkles } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useRef, useState } from 'react';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { ContactCard } from '@/components/admin/settings/contact-card';
import { FooterCard } from '@/components/admin/settings/footer-card';
import { GeneralCard } from '@/components/admin/settings/general-card';
import {
    normalizeHomepageTranslations,
    transformHomepageTranslationsPayload,
} from '@/components/admin/settings/helpers';
import { RetentionCard } from '@/components/admin/settings/retention-card';
import { SeoCard } from '@/components/admin/settings/seo-card';
import type {
    FooterText,
    HomepageTranslations,
    SeoSettings,
    SiteSettings,
    SiteSettingsForm,
    WhatsappSettings,
} from '@/components/admin/settings/types';
import { WhatsappCard } from '@/components/admin/settings/whatsapp-card';
import { UnsavedChangesDialog } from '@/components/admin/unsaved-changes-dialog';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { resolveRovingIndex } from '@/lib/keyboard-nav';
import { dashboard } from '@/routes/admin';
import activityLog from '@/routes/admin/activity-log';
import aiAssistant from '@/routes/admin/ai-assistant';
import backups from '@/routes/admin/backups';
import homepage from '@/routes/admin/homepage';
import { updateSection } from '@/routes/admin/settings';
import settingsLanguages from '@/routes/admin/settings/languages';

type SettingsTab =
    'identity' | 'contact' | 'seo' | 'languages' | 'ai' | 'system';

/** Section yang benar-benar disimpan lewat saveSection (tab lain tak punya form). */
export type SettingsSection = 'identity' | 'contact' | 'seo' | 'system';

/**
 * Field form milik tiap section. Satu useForm dipakai semua tab, jadi
 * kepemilikan field ini yang menentukan baseline/dirty/error per tab:
 * menyimpan satu section hanya boleh menandai field-nya sendiri bersih.
 */
export const SETTINGS_SECTION_FIELDS: Record<
    SettingsSection,
    readonly (keyof SiteSettingsForm)[]
> = {
    identity: ['site_name', 'logo_path', 'favicon_path', 'footer_text'],
    contact: [
        'address',
        'phone',
        'email',
        'social_links',
        'maps_embed',
        'contact_notification_email',
        'whatsapp_number',
        'whatsapp_enabled',
        'whatsapp_default_message',
        'ecourt_url',
        'footer_cta_eyebrow',
        'footer_cta_title',
        'footer_cta_subtitle',
        'footer_cta_ecourt',
        'footer_cta_complaint',
    ],
    seo: [
        'default_meta_title',
        'default_meta_description',
        'og_default_image_path',
        'default_og_type',
    ],
    system: ['retention_contact_months', 'retention_rating_months'],
};

export type SettingsSectionBaseline = Record<
    SettingsSection,
    Partial<SiteSettingsForm>
>;

/** Klon nilai form (plain JSON) agar baseline tak ikut berubah saat edit. */
function cloneFormValue<T>(value: T): T {
    return value === undefined
        ? value
        : (JSON.parse(JSON.stringify(value)) as T);
}

/** Kesetaraan mendalam untuk nilai form (objek tak peduli urutan kunci). */
function formValueEquals(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) {
        return true;
    }

    if (
        typeof a !== 'object' ||
        typeof b !== 'object' ||
        a === null ||
        b === null
    ) {
        return false;
    }

    if (Array.isArray(a) || Array.isArray(b)) {
        return (
            Array.isArray(a) &&
            Array.isArray(b) &&
            a.length === b.length &&
            a.every((item, index) => formValueEquals(item, b[index]))
        );
    }

    const aRecord = a as Record<string, unknown>;
    const bRecord = b as Record<string, unknown>;
    const aKeys = Object.keys(aRecord);
    const bKeys = Object.keys(bRecord);

    return (
        aKeys.length === bKeys.length &&
        aKeys.every(
            (key) =>
                key in bRecord && formValueEquals(aRecord[key], bRecord[key]),
        )
    );
}

/** Salinan nilai field satu section dari data form saat ini. */
export function pickSettingsSectionValues(
    data: SiteSettingsForm,
    section: SettingsSection,
): Partial<SiteSettingsForm> {
    const values: Record<string, unknown> = {};

    for (const field of SETTINGS_SECTION_FIELDS[section]) {
        values[field] = cloneFormValue(data[field]);
    }

    return values as Partial<SiteSettingsForm>;
}

/** Baseline awal: nilai tersimpan server untuk semua section. */
export function buildSettingsSectionBaseline(
    data: SiteSettingsForm,
): SettingsSectionBaseline {
    return {
        identity: pickSettingsSectionValues(data, 'identity'),
        contact: pickSettingsSectionValues(data, 'contact'),
        seo: pickSettingsSectionValues(data, 'seo'),
        system: pickSettingsSectionValues(data, 'system'),
    };
}

/** True bila ada field section ini yang berbeda dari baseline tersimpan. */
export function settingsSectionIsDirty(
    data: SiteSettingsForm,
    baseline: SettingsSectionBaseline,
    section: SettingsSection,
): boolean {
    return SETTINGS_SECTION_FIELDS[section].some(
        (field) => !formValueEquals(data[field], baseline[section][field]),
    );
}

/** Section pemilik kunci error (termasuk kunci bersarang `footer_text.0.value`). */
export function settingsErrorSection(errorKey: string): SettingsSection | null {
    const rootField = errorKey.split('.')[0] as keyof SiteSettingsForm;
    const sections = Object.keys(SETTINGS_SECTION_FIELDS) as SettingsSection[];

    return (
        sections.find((section) =>
            SETTINGS_SECTION_FIELDS[section].includes(rootField),
        ) ?? null
    );
}

/**
 * Error milik section LAIN yang wajib dipertahankan saat satu section
 * disimpan/gagal: Inertia mengganti seluruh objek error tiap submit,
 * padahal error tab lain masih relevan selama tab itu belum disimpan.
 */
export function otherSettingsSectionErrors(
    errors: Record<string, string | undefined>,
    section: SettingsSection,
): Record<string, string> {
    const preserved: Record<string, string> = {};

    for (const [key, message] of Object.entries(errors)) {
        if (message !== undefined && settingsErrorSection(key) !== section) {
            preserved[key] = message;
        }
    }

    return preserved;
}

export default function SiteSettingsIndex({
    site,
    seo,
    footerText,
    whatsapp,
    languages,
    translations,
    canAccessSystem = true,
    initialTab = 'identity',
}: {
    site: SiteSettings;
    seo: SeoSettings;
    footerText: FooterText[];
    whatsapp: WhatsappSettings;
    languages: LanguageOption[];
    translations: HomepageTranslations;
    canAccessSystem?: boolean;
    initialTab?: string;
}) {
    const allowedTabs: SettingsTab[] = canAccessSystem
        ? ['identity', 'contact', 'seo', 'languages', 'ai', 'system']
        : ['identity', 'contact'];

    const [activeTab, setActiveTab] = useState<SettingsTab>(
        allowedTabs.includes(initialTab as SettingsTab)
            ? (initialTab as SettingsTab)
            : 'identity',
    );
    const [prevInitialTab, setPrevInitialTab] = useState(initialTab);

    if (prevInitialTab !== initialTab) {
        setPrevInitialTab(initialTab);

        if (allowedTabs.includes(initialTab as SettingsTab)) {
            setActiveTab(initialTab as SettingsTab);
        }
    }

    const normalizedTranslations = normalizeHomepageTranslations(
        languages,
        translations,
    );
    const footerValues = Object.fromEntries(
        languages.map((language) => [
            language.id,
            footerText.find(
                (translation) => translation.language_id === language.id,
            )?.value ?? '',
        ]),
    );

    const initialData: SiteSettingsForm = {
        ...site,
        ...seo,
        ...normalizedTranslations,
        social_links: { ...site.social_links },
        footer_text: footerValues,
        whatsapp_number: whatsapp.number,
        whatsapp_enabled: whatsapp.enabled,
        whatsapp_default_message: whatsapp.default_message,
    };

    const form = useForm<SiteSettingsForm>(initialData);

    // Baseline tersimpan per section, dikelola sendiri — BUKAN form.isDirty.
    // Satu useForm untuk semua tab berarti baseline Inertia bisa menganggap
    // edit tab lain ikut tersimpan saat satu section disimpan; baseline ini
    // hanya maju untuk field section yang benar-benar terkirim dan sukses.
    const [sectionBaseline, setSectionBaseline] =
        useState<SettingsSectionBaseline>(() =>
            buildSettingsSectionBaseline(initialData),
        );

    const dirtySections: Record<SettingsSection, boolean> = {
        identity: settingsSectionIsDirty(
            form.data,
            sectionBaseline,
            'identity',
        ),
        contact: settingsSectionIsDirty(form.data, sectionBaseline, 'contact'),
        seo: settingsSectionIsDirty(form.data, sectionBaseline, 'seo'),
        system: settingsSectionIsDirty(form.data, sectionBaseline, 'system'),
    };
    const anySectionDirty = Object.values(dirtySections).some(Boolean);

    const unsavedGuard = useUnsavedChangesGuard({
        isDirty: anySectionDirty,
        isProcessing: form.processing,
    });

    const footerErrors: Record<number, string | undefined> = {};
    languages.forEach((language, index) => {
        footerErrors[language.id] = (form.errors as Record<string, string>)[
            `footer_text.${index}.value`
        ];
    });

    function saveSection(section: SettingsSection) {
        // Potret nilai yang benar-benar dikirim section ini + error tab lain
        // saat ini. Edit yang terjadi selama request berjalan tidak ikut
        // ditandai tersimpan, dan error tab lain tidak ikut terhapus.
        const submittedValues = pickSettingsSectionValues(form.data, section);
        const baselineBeforeSave = sectionBaseline;
        const errorsBeforeSave = {
            ...(form.errors as Record<string, string | undefined>),
        };

        form.transform((data) => {
            if (section === 'identity') {
                return {
                    site_name: data.site_name,
                    logo_path: data.logo_path || null,
                    favicon_path: data.favicon_path || null,
                    footer_text: languages.map((language) => ({
                        language_id: language.id,
                        value: data.footer_text[language.id] ?? '',
                    })),
                };
            }

            if (section === 'contact') {
                const hpPayload = transformHomepageTranslationsPayload(
                    data,
                    languages,
                );

                return {
                    address: data.address || null,
                    phone: data.phone || '',
                    email: data.email || null,
                    social_links: Object.fromEntries(
                        Object.entries(data.social_links).filter(
                            ([, value]) => value,
                        ),
                    ),
                    maps_embed: data.maps_embed || null,
                    contact_notification_email:
                        data.contact_notification_email || null,
                    whatsapp_number: data.whatsapp_number || '',
                    whatsapp_enabled: data.whatsapp_enabled,
                    whatsapp_default_message:
                        data.whatsapp_default_message || '',
                    ecourt_url: data.ecourt_url || null,
                    footer_cta_eyebrow: hpPayload.footer_cta_eyebrow,
                    footer_cta_title: hpPayload.footer_cta_title,
                    footer_cta_subtitle: hpPayload.footer_cta_subtitle,
                    footer_cta_ecourt: hpPayload.footer_cta_ecourt,
                    footer_cta_complaint: hpPayload.footer_cta_complaint,
                };
            }

            if (section === 'seo') {
                return {
                    default_meta_title: data.default_meta_title || null,
                    default_meta_description:
                        data.default_meta_description || null,
                    og_default_image_path: data.og_default_image_path || null,
                    default_og_type: data.default_og_type,
                };
            }

            return {
                retention_contact_months: Number(data.retention_contact_months),
                retention_rating_months: Number(data.retention_rating_months),
            };
        });

        form.patch(updateSection.url(section), {
            preserveScroll: true,
            // State halaman (termasuk edit tab lain yang belum disimpan)
            // wajib bertahan melewati redirect balik setelah simpan.
            preserveState: true,
            onSuccess: () => {
                // Hanya field section ini yang baseline-nya maju, ke nilai
                // yang terkirim. Section lain tetap dibandingkan dengan
                // baseline lamanya, jadi edit-nya tetap dirty.
                setSectionBaseline((previous) => ({
                    ...previous,
                    [section]: submittedValues,
                }));

                // Samakan juga defaults Inertia: section ini ke nilai
                // terkirim, section lain kembali ke baseline tersimpannya
                // (Inertia dapat memajukan seluruh defaults saat sukses).
                form.setDefaults({
                    ...baselineBeforeSave.identity,
                    ...baselineBeforeSave.contact,
                    ...baselineBeforeSave.seo,
                    ...baselineBeforeSave.system,
                    ...submittedValues,
                });

                // Error section ini selesai; error tab lain dipertahankan.
                const preservedErrors = otherSettingsSectionErrors(
                    errorsBeforeSave,
                    section,
                );
                form.clearErrors();

                if (Object.keys(preservedErrors).length > 0) {
                    form.setError(
                        preservedErrors as Partial<
                            Record<keyof SiteSettingsForm, string>
                        >,
                    );
                }
            },
            onError: (errors) => {
                // Validasi gagal hanya untuk section ini: baseline tak
                // bergerak (semua tab tetap dirty seperti sebelumnya) dan
                // error tab lain yang sudah ada digabungkan kembali.
                const preservedErrors = otherSettingsSectionErrors(
                    errorsBeforeSave,
                    section,
                );

                if (Object.keys(preservedErrors).length > 0) {
                    form.setError({
                        ...preservedErrors,
                        ...(errors as Record<string, string>),
                    } as Partial<Record<keyof SiteSettingsForm, string>>);
                }
            },
        });
    }

    const tabItems: { key: SettingsTab; label: string }[] = [
        { key: 'identity', label: 'Identitas Website' },
        { key: 'contact', label: 'Kontak & Layanan' },
        ...(canAccessSystem
            ? ([
                  { key: 'seo', label: 'SEO & Mesin Pencari' },
                  { key: 'languages', label: 'Bahasa' },
                  { key: 'ai', label: 'Asisten AI' },
                  { key: 'system', label: 'Pemeliharaan Sistem' },
              ] as const)
            : []),
    ];

    const tabButtonRefs = useRef<
        Partial<Record<SettingsTab, HTMLButtonElement | null>>
    >({});

    function handleTabKeyDown(
        event: KeyboardEvent<HTMLButtonElement>,
        currentIndex: number,
    ): void {
        const nextIndex = resolveRovingIndex(
            currentIndex,
            tabItems.length,
            event.key,
        );

        if (nextIndex === null) {
            return;
        }

        event.preventDefault();
        const nextTab = tabItems[nextIndex];

        if (!nextTab) {
            return;
        }

        setActiveTab(nextTab.key);
        tabButtonRefs.current[nextTab.key]?.focus();
    }

    const pageTitle = canAccessSystem
        ? 'Pengaturan Website & Sistem'
        : 'Identitas & Kontak Website';

    return (
        <>
            <Head title={pageTitle} />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">{pageTitle}</h1>
                        <p className="text-sm text-muted-foreground">
                            Pengaturan dipisahkan per topik agar perubahan mudah
                            ditemukan dan disimpan secara terpisah tanpa risiko
                            menimpa pengaturan lain.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href={homepage.index.url()}>
                            <Home className="size-4" aria-hidden="true" />
                            Buka Kelola Beranda
                        </Link>
                    </Button>
                </div>

                <div
                    role="tablist"
                    aria-label="Kategori pengaturan"
                    className="flex flex-wrap gap-1.5 border-b pb-3"
                >
                    {tabItems.map((tab, index) => {
                        const isSelected = activeTab === tab.key;
                        const tabDirty =
                            tab.key in dirtySections &&
                            dirtySections[tab.key as SettingsSection];

                        return (
                            <Button
                                key={tab.key}
                                id={`settings-tab-btn-${tab.key}`}
                                ref={(element) => {
                                    tabButtonRefs.current[tab.key] = element;
                                }}
                                type="button"
                                role="tab"
                                size="sm"
                                tabIndex={isSelected ? 0 : -1}
                                aria-selected={isSelected}
                                aria-controls={`settings-panel-${tab.key}`}
                                aria-label={
                                    tabDirty
                                        ? `${tab.label} (belum disimpan)`
                                        : tab.label
                                }
                                data-dirty={tabDirty || undefined}
                                variant={isSelected ? 'default' : 'outline'}
                                onClick={() => setActiveTab(tab.key)}
                                onKeyDown={(event) =>
                                    handleTabKeyDown(event, index)
                                }
                                data-testid={`settings-tab-${tab.key}`}
                            >
                                {tab.label}
                                {tabDirty && (
                                    <span
                                        data-testid={`settings-tab-dirty-${tab.key}`}
                                        className="ml-1.5 inline-flex items-center gap-1 text-[11px] font-medium"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="size-1.5 rounded-full bg-amber-500"
                                        />
                                        Belum disimpan
                                    </span>
                                )}
                            </Button>
                        );
                    })}
                </div>

                {tabItems.map((tab) => {
                    const isPanelActive = activeTab === tab.key;

                    return (
                        <div
                            key={tab.key}
                            id={`settings-panel-${tab.key}`}
                            role="tabpanel"
                            aria-labelledby={`settings-tab-btn-${tab.key}`}
                            hidden={!isPanelActive}
                        >
                            {isPanelActive && tab.key === 'identity' && (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        saveSection('identity');
                                    }}
                                    className="space-y-6"
                                >
                                    <GeneralCard form={form} />
                                    <FooterCard
                                        form={form}
                                        languages={languages}
                                        footerErrors={footerErrors}
                                    />
                                    <div className="flex justify-end">
                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            data-testid="save-settings-identity"
                                        >
                                            <Save
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            {form.processing
                                                ? 'Menyimpan…'
                                                : 'Simpan Identitas Website'}
                                        </Button>
                                    </div>
                                </form>
                            )}

                            {isPanelActive && tab.key === 'contact' && (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        saveSection('contact');
                                    }}
                                    className="space-y-6"
                                >
                                    <ContactCard form={form} />
                                    <WhatsappCard form={form} />
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>
                                                Tautan e-Court &amp; Ajakan
                                                Layanan di Footer
                                            </CardTitle>
                                            <CardDescription>
                                                Alamat layanan e-Court Mahkamah
                                                Agung serta teks ajakan
                                                bertindak di bagian bawah
                                                website.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="space-y-1">
                                                <label
                                                    htmlFor="settings-ecourt-url"
                                                    className="text-sm font-medium"
                                                >
                                                    Alamat URL e-Court (wajib
                                                    https://)
                                                </label>
                                                <input
                                                    id="settings-ecourt-url"
                                                    type="url"
                                                    value={
                                                        form.data.ecourt_url ??
                                                        ''
                                                    }
                                                    onChange={(e) =>
                                                        form.setData(
                                                            'ecourt_url',
                                                            e.target.value ||
                                                                null,
                                                        )
                                                    }
                                                    placeholder="https://ecourt.mahkamahagung.go.id"
                                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                />
                                                {form.errors.ecourt_url && (
                                                    <p className="text-xs text-destructive">
                                                        {form.errors.ecourt_url}
                                                    </p>
                                                )}
                                            </div>
                                            {languages.map((lang) => (
                                                <div
                                                    key={lang.id}
                                                    className="grid gap-3 rounded-lg border p-3 md:grid-cols-2"
                                                >
                                                    <p className="text-xs font-semibold text-muted-foreground md:col-span-2">
                                                        Teks Pita Footer —{' '}
                                                        {lang.name} (
                                                        {lang.code.toUpperCase()}
                                                        )
                                                    </p>
                                                    <div className="space-y-1">
                                                        <label
                                                            htmlFor={`fcta-eyebrow-${lang.id}`}
                                                            className="text-xs font-medium"
                                                        >
                                                            Label kecil
                                                        </label>
                                                        <input
                                                            id={`fcta-eyebrow-${lang.id}`}
                                                            value={
                                                                form.data
                                                                    .footer_cta_eyebrow[
                                                                    lang.id
                                                                ] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                form.setData(
                                                                    'footer_cta_eyebrow',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .footer_cta_eyebrow,
                                                                        [lang.id]:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label
                                                            htmlFor={`fcta-title-${lang.id}`}
                                                            className="text-xs font-medium"
                                                        >
                                                            Judul ajakan
                                                        </label>
                                                        <input
                                                            id={`fcta-title-${lang.id}`}
                                                            value={
                                                                form.data
                                                                    .footer_cta_title[
                                                                    lang.id
                                                                ] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                form.setData(
                                                                    'footer_cta_title',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .footer_cta_title,
                                                                        [lang.id]:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                    <div className="space-y-1 md:col-span-2">
                                                        <label
                                                            htmlFor={`fcta-sub-${lang.id}`}
                                                            className="text-xs font-medium"
                                                        >
                                                            Subjudul ajakan
                                                        </label>
                                                        <input
                                                            id={`fcta-sub-${lang.id}`}
                                                            value={
                                                                form.data
                                                                    .footer_cta_subtitle[
                                                                    lang.id
                                                                ] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                form.setData(
                                                                    'footer_cta_subtitle',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .footer_cta_subtitle,
                                                                        [lang.id]:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label
                                                            htmlFor={`fcta-ec-${lang.id}`}
                                                            className="text-xs font-medium"
                                                        >
                                                            Label tombol e-Court
                                                        </label>
                                                        <input
                                                            id={`fcta-ec-${lang.id}`}
                                                            value={
                                                                form.data
                                                                    .footer_cta_ecourt[
                                                                    lang.id
                                                                ] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                form.setData(
                                                                    'footer_cta_ecourt',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .footer_cta_ecourt,
                                                                        [lang.id]:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label
                                                            htmlFor={`fcta-comp-${lang.id}`}
                                                            className="text-xs font-medium"
                                                        >
                                                            Label tombol
                                                            Pengaduan
                                                        </label>
                                                        <input
                                                            id={`fcta-comp-${lang.id}`}
                                                            value={
                                                                form.data
                                                                    .footer_cta_complaint[
                                                                    lang.id
                                                                ] ?? ''
                                                            }
                                                            onChange={(e) =>
                                                                form.setData(
                                                                    'footer_cta_complaint',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .footer_cta_complaint,
                                                                        [lang.id]:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </CardContent>
                                    </Card>
                                    <div className="flex justify-end">
                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            data-testid="save-settings-contact"
                                        >
                                            <Save
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            {form.processing
                                                ? 'Menyimpan…'
                                                : 'Simpan Kontak & Layanan'}
                                        </Button>
                                    </div>
                                </form>
                            )}

                            {isPanelActive &&
                                canAccessSystem &&
                                tab.key === 'seo' && (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            saveSection('seo');
                                        }}
                                        className="space-y-6"
                                    >
                                        <SeoCard form={form} />
                                        <div className="flex justify-end">
                                            <Button
                                                type="submit"
                                                disabled={form.processing}
                                                data-testid="save-settings-seo"
                                            >
                                                <Save
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                                {form.processing
                                                    ? 'Menyimpan…'
                                                    : 'Simpan Pengaturan SEO'}
                                            </Button>
                                        </div>
                                    </form>
                                )}

                            {isPanelActive &&
                                canAccessSystem &&
                                tab.key === 'languages' && (
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Languages
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                                Bahasa Publikasi Website
                                            </CardTitle>
                                            <CardDescription>
                                                Aktifkan bahasa yang tersedia
                                                bagi pengunjung dan tentukan
                                                bahasa utama situs.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <p className="text-sm">
                                                Bahasa aktif saat ini:{' '}
                                                <strong>
                                                    {languages
                                                        .map(
                                                            (l) =>
                                                                `${l.name} (${l.code.toUpperCase()})`,
                                                        )
                                                        .join(', ')}
                                                </strong>
                                            </p>
                                            <Button asChild>
                                                <Link
                                                    href={settingsLanguages.index.url()}
                                                >
                                                    Kelola Daftar Bahasa
                                                    <ExternalLink
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                </Link>
                                            </Button>
                                        </CardContent>
                                    </Card>
                                )}

                            {isPanelActive &&
                                canAccessSystem &&
                                tab.key === 'ai' && (
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Sparkles
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                                Asisten AI & Gaya Bahasa
                                            </CardTitle>
                                            <CardDescription>
                                                Atur pedoman gaya penulisan
                                                berita resmi serta koneksi
                                                provider AI untuk terjemahan,
                                                koreksi teks, dan chatbot FAQ.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <Button asChild>
                                                <Link
                                                    href={aiAssistant.index.url()}
                                                >
                                                    Buka Pengaturan Asisten AI
                                                </Link>
                                            </Button>
                                        </CardContent>
                                    </Card>
                                )}

                            {isPanelActive &&
                                canAccessSystem &&
                                tab.key === 'system' && (
                                    <div className="space-y-6">
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                saveSection('system');
                                            }}
                                            className="space-y-4"
                                        >
                                            <RetentionCard form={form} />
                                            <div className="flex justify-end">
                                                <Button
                                                    type="submit"
                                                    disabled={form.processing}
                                                    data-testid="save-settings-system"
                                                >
                                                    <Save
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    {form.processing
                                                        ? 'Menyimpan…'
                                                        : 'Simpan Retensi Data'}
                                                </Button>
                                            </div>
                                        </form>

                                        <Card>
                                            <CardHeader>
                                                <CardTitle>
                                                    Pemeliharaan Sistem
                                                </CardTitle>
                                                <CardDescription>
                                                    Akses cepat audit aktivitas
                                                    pengguna dan pencadangan
                                                    basis data.
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="flex flex-wrap gap-3">
                                                <Button
                                                    variant="outline"
                                                    asChild
                                                >
                                                    <Link
                                                        href={activityLog.index.url()}
                                                    >
                                                        Log Aktivitas
                                                    </Link>
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    asChild
                                                >
                                                    <Link
                                                        href={backups.index.url()}
                                                    >
                                                        Cadangan Sistem
                                                    </Link>
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    </div>
                                )}
                        </div>
                    );
                })}
            </div>

            <UnsavedChangesDialog
                open={unsavedGuard.pendingUrl !== null}
                isProcessing={unsavedGuard.isProcessing}
                onStay={unsavedGuard.cancelLeave}
                onLeave={unsavedGuard.confirmLeave}
            />
        </>
    );
}

SiteSettingsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Pengaturan Website', href: '/admin/website-settings' },
    ],
};
