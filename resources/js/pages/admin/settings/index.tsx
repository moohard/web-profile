import { Head, useForm } from '@inertiajs/react';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { ContactCard } from '@/components/admin/settings/contact-card';
import { CtaCopyCard } from '@/components/admin/settings/cta-copy-card';
import { FooterCard } from '@/components/admin/settings/footer-card';
import { GeneralCard } from '@/components/admin/settings/general-card';
import {
    normalizeHomepageTranslations,
    transformHomepageTranslationsPayload,
} from '@/components/admin/settings/helpers';
import { HeroCard } from '@/components/admin/settings/hero-card';
import { HomepagePortalCard } from '@/components/admin/settings/homepage-portal-card';
import { RetentionCard } from '@/components/admin/settings/retention-card';
import { SectionTextsCard } from '@/components/admin/settings/section-texts-card';
import { SeoCard } from '@/components/admin/settings/seo-card';
import { StatsCard } from '@/components/admin/settings/stats-card';
import { SurveyCard } from '@/components/admin/settings/survey-card';
import type {
    FooterText,
    HomepageTranslations,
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
    translations,
}: {
    site: SiteSettings;
    seo: SeoSettings;
    footerText: FooterText[];
    whatsapp: WhatsappSettings;
    languages: LanguageOption[];
    translations: HomepageTranslations;
}) {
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
            ...transformHomepageTranslationsPayload(data, languages),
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

                    <HeroCard form={form} languages={languages} />

                    <StatsCard form={form} />

                    <HomepagePortalCard form={form} languages={languages} />

                    <CtaCopyCard form={form} languages={languages} />

                    <SurveyCard form={form} />

                    <SectionTextsCard form={form} languages={languages} />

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
