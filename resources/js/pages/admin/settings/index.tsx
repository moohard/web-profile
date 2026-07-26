import { Head, useForm } from '@inertiajs/react';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { SECTION_TEXT_ORDER } from '@/components/admin/settings/constants';
import { ContactCard } from '@/components/admin/settings/contact-card';
import { FooterCard } from '@/components/admin/settings/footer-card';
import { GeneralCard } from '@/components/admin/settings/general-card';
import { emptyServiceHour } from '@/components/admin/settings/helpers';
import { HeroCard } from '@/components/admin/settings/hero-card';
import { HomepagePortalCard } from '@/components/admin/settings/homepage-portal-card';
import { RetentionCard } from '@/components/admin/settings/retention-card';
import { SectionTextsCard } from '@/components/admin/settings/section-texts-card';
import { SeoCard } from '@/components/admin/settings/seo-card';
import { StatsCard } from '@/components/admin/settings/stats-card';
import { SurveyCard } from '@/components/admin/settings/survey-card';
import type {
    FooterText,
    SeoSettings,
    SiteSettings,
    SiteSettingsForm,
    WhatsappSettings,
} from '@/components/admin/settings/types';
import { WhatsappCard } from '@/components/admin/settings/whatsapp-card';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import { update } from '@/routes/admin/settings';

export default function SiteSettingsIndex({
    site,
    seo,
    footerText,
    whatsapp,
    languages,
}: {
    site: SiteSettings;
    seo: SeoSettings;
    footerText: FooterText[];
    whatsapp: WhatsappSettings;
    languages: LanguageOption[];
}) {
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
        social_links: { ...site.social_links },
        marquee_items: site.marquee_items ?? [],
        homepage_section_texts: SECTION_TEXT_ORDER.map((key) => {
            const existing = site.homepage_section_texts?.find(
                (row) => row.key === key,
            );

            return {
                key,
                eyebrow: existing?.eyebrow ?? '',
                title: existing?.title ?? '',
                subtitle: existing?.subtitle ?? '',
            };
        }),
        service_hours:
            site.service_hours?.length > 0
                ? site.service_hours.map((row) => ({
                      label: row.label ?? '',
                      hours: row.hours ?? '',
                      note: row.note ?? null,
                  }))
                : [emptyServiceHour()],
        footer_text: footerValues,
        whatsapp_number: whatsapp.number,
        whatsapp_enabled: whatsapp.enabled,
        whatsapp_default_message: whatsapp.default_message,
    });

    // Key error footer memakai indeks array `languages` (footer_text.N.value),
    // urutan yang sama dipakai form.transform di bawah saat menyusun payload.
    // Kedua sisi harus tetap konsisten — jangan pisahkan tanpa memindah keduanya.
    const footerErrors: Record<number, string | undefined> = {};
    languages.forEach((language, index) => {
        footerErrors[language.id] = (form.errors as Record<string, string>)[
            `footer_text.${index}.value`
        ];
    });

    function submit(event: { preventDefault(): void }) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            social_links: Object.fromEntries(
                Object.entries(data.social_links).filter(([, value]) => value),
            ),
            footer_text: languages.map((language) => ({
                language_id: language.id,
                value: data.footer_text[language.id] ?? '',
            })),
        }));
        form.put(update.url(), { preserveScroll: true });
    }

    return (
        <>
            <Head title="Pengaturan Situs" />
            <div className="space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-semibold">Pengaturan Situs</h1>
                    <p className="text-sm text-muted-foreground">
                        Kelola identitas, SEO, kontak, portal beranda, footer,
                        dan WhatsApp situs.
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-6">
                    <GeneralCard form={form} />

                    <SeoCard form={form} />

                    <HeroCard form={form} />

                    <StatsCard form={form} />

                    <HomepagePortalCard form={form} />

                    <SurveyCard form={form} />

                    <SectionTextsCard form={form} />

                    <ContactCard form={form} />

                    <FooterCard
                        form={form}
                        languages={languages}
                        footerErrors={footerErrors}
                    />

                    <WhatsappCard form={form} />

                    <RetentionCard form={form} />

                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : 'Simpan pengaturan'}
                    </Button>
                </form>
            </div>
        </>
    );
}

SiteSettingsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Pengaturan Situs', href: '/admin/settings' },
    ],
};
