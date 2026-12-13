import { Head, Link, useForm } from '@inertiajs/react';
import { ExternalLink, Home, Languages, Save, Sparkles } from 'lucide-react';
import { useState } from 'react';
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
import { dashboard } from '@/routes/admin';
import activityLog from '@/routes/admin/activity-log';
import aiAssistant from '@/routes/admin/ai-assistant';
import backups from '@/routes/admin/backups';
import homepage from '@/routes/admin/homepage';
import { updateSection } from '@/routes/admin/settings';
import settingsLanguages from '@/routes/admin/settings/languages';

type SettingsTab =
    'identity' | 'contact' | 'seo' | 'languages' | 'ai' | 'system';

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

    const form = useForm<SiteSettingsForm>({
        ...site,
        ...seo,
        ...normalizedTranslations,
        social_links: { ...site.social_links },
        footer_text: footerValues,
        whatsapp_number: whatsapp.number,
        whatsapp_enabled: whatsapp.enabled,
        whatsapp_default_message: whatsapp.default_message,
    });

    const unsavedGuard = useUnsavedChangesGuard({
        isDirty: form.isDirty,
        isProcessing: form.processing,
    });

    const footerErrors: Record<number, string | undefined> = {};
    languages.forEach((language, index) => {
        footerErrors[language.id] = (form.errors as Record<string, string>)[
            `footer_text.${index}.value`
        ];
    });

    function saveSection(section: 'identity' | 'contact' | 'seo' | 'system') {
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

        form.patch(updateSection.url(section), { preserveScroll: true });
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
                    {tabItems.map((tab) => (
                        <Button
                            key={tab.key}
                            type="button"
                            role="tab"
                            size="sm"
                            aria-selected={activeTab === tab.key}
                            variant={
                                activeTab === tab.key ? 'default' : 'outline'
                            }
                            onClick={() => setActiveTab(tab.key)}
                            data-testid={`settings-tab-${tab.key}`}
                        >
                            {tab.label}
                        </Button>
                    ))}
                </div>

                {activeTab === 'identity' && (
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
                                <Save className="size-4" aria-hidden="true" />
                                {form.processing
                                    ? 'Menyimpan…'
                                    : 'Simpan Identitas Website'}
                            </Button>
                        </div>
                    </form>
                )}

                {activeTab === 'contact' && (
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
                                    Tautan e-Court &amp; Ajakan Layanan di
                                    Footer
                                </CardTitle>
                                <CardDescription>
                                    Alamat layanan e-Court Mahkamah Agung serta
                                    teks ajakan bertindak di bagian bawah
                                    website.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-1">
                                    <label
                                        htmlFor="settings-ecourt-url"
                                        className="text-sm font-medium"
                                    >
                                        Alamat URL e-Court (wajib https://)
                                    </label>
                                    <input
                                        id="settings-ecourt-url"
                                        type="url"
                                        value={form.data.ecourt_url ?? ''}
                                        onChange={(e) =>
                                            form.setData(
                                                'ecourt_url',
                                                e.target.value || null,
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
                                            Teks Pita Footer — {lang.name} (
                                            {lang.code.toUpperCase()})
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
                                                            ...form.data
                                                                .footer_cta_eyebrow,
                                                            [lang.id]:
                                                                e.target.value,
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
                                                    form.data.footer_cta_title[
                                                        lang.id
                                                    ] ?? ''
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'footer_cta_title',
                                                        {
                                                            ...form.data
                                                                .footer_cta_title,
                                                            [lang.id]:
                                                                e.target.value,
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
                                                            ...form.data
                                                                .footer_cta_subtitle,
                                                            [lang.id]:
                                                                e.target.value,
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
                                                    form.data.footer_cta_ecourt[
                                                        lang.id
                                                    ] ?? ''
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'footer_cta_ecourt',
                                                        {
                                                            ...form.data
                                                                .footer_cta_ecourt,
                                                            [lang.id]:
                                                                e.target.value,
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
                                                Label tombol Pengaduan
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
                                                            ...form.data
                                                                .footer_cta_complaint,
                                                            [lang.id]:
                                                                e.target.value,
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
                                <Save className="size-4" aria-hidden="true" />
                                {form.processing
                                    ? 'Menyimpan…'
                                    : 'Simpan Kontak & Layanan'}
                            </Button>
                        </div>
                    </form>
                )}

                {canAccessSystem && activeTab === 'seo' && (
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
                                <Save className="size-4" aria-hidden="true" />
                                {form.processing
                                    ? 'Menyimpan…'
                                    : 'Simpan Pengaturan SEO'}
                            </Button>
                        </div>
                    </form>
                )}

                {canAccessSystem && activeTab === 'languages' && (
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
                                Aktifkan bahasa yang tersedia bagi pengunjung
                                dan tentukan bahasa utama situs.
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
                                <Link href={settingsLanguages.index.url()}>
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

                {canAccessSystem && activeTab === 'ai' && (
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
                                Atur pedoman gaya penulisan berita resmi serta
                                koneksi provider AI untuk terjemahan, koreksi
                                teks, dan chatbot FAQ.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Button asChild>
                                <Link href={aiAssistant.index.url()}>
                                    Buka Pengaturan Asisten AI
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {canAccessSystem && activeTab === 'system' && (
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
                                <CardTitle>Pemeliharaan Sistem</CardTitle>
                                <CardDescription>
                                    Akses cepat audit aktivitas pengguna dan
                                    pencadangan basis data.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-wrap gap-3">
                                <Button variant="outline" asChild>
                                    <Link href={activityLog.index.url()}>
                                        Log Aktivitas
                                    </Link>
                                </Button>
                                <Button variant="outline" asChild>
                                    <Link href={backups.index.url()}>
                                        Cadangan Sistem
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            <UnsavedChangesDialog
                open={unsavedGuard.pendingUrl !== null}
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
