import { Head, usePage } from '@inertiajs/react';
import { LazyMotion, domAnimation } from 'motion/react';
import type { ReactNode } from 'react';
import { AccessibilityToolbar } from '@/components/public/accessibility-toolbar';
import { AnnouncementTicker } from '@/components/public/announcement-ticker';
import { FaqChat } from '@/components/public/faq-chat';
import { Hero } from '@/components/public/hero';
import { PublicFlashToaster } from '@/components/public/public-flash-toaster';
import { SiteFooter } from '@/components/public/site-footer';
import { SiteHeader } from '@/components/public/site-header';
import { TopBar } from '@/components/public/top-bar';
import { WhatsappFloat } from '@/components/public/whatsapp-float';
import { WidgetRenderer } from '@/components/public/widget-renderer';
import type { WidgetItem } from '@/components/public/widget-renderer';
import { JsonLd } from '@/components/seo/json-ld';
import { MetaHead } from '@/components/seo/meta-head';
import type { PublicLayoutProps as PublicLayoutBaseProps } from '@/types';
import type { PublicUiStrings } from '@/types/public-ui-strings';

export type PublicMenuItem = {
    label: string;
    caption?: string | null;
    url?: string;
    children?: PublicMenuItem[];
};

export type HeroBannerItem = {
    id: number | string;
    title: string;
    subtitle?: string | null;
    eyebrow?: string | null;
    image_path?: string | null;
    video_path?: string | null;
    media_type?: 'image' | 'video';
    cta_text?: string | null;
    cta_link?: string | null;
    secondary_cta_text?: string | null;
    secondary_cta_link?: string | null;
    sort_order?: number | null;
};

export type PublicRegion = {
    hero?: {
        enabled: boolean;
        mediaType?: 'image' | 'video';
        image?: string;
        heading?: string;
        subheading?: string;
        ctaText?: string;
        ctaLink?: string;
        socialLinks?: Record<string, string>;
        address?: string | null;
        weekdayHours?: string | null;
        banners?: HeroBannerItem[];
    };
    sidebar?: { enabled: boolean; widgets: WidgetItem[] };
    widgets: {
        beforeContent: WidgetItem[];
        afterContent: WidgetItem[];
        sidebar: WidgetItem[];
        footer: WidgetItem[];
    };
};

/** Props layout yang di-share dari controller publik. */
export type PublicLayoutSharedProps = PublicLayoutBaseProps & {
    locale: string;
    homeUrl: string;
    localeLinks: {
        code: string;
        name: string;
        url: string | null;
        isCurrent: boolean;
        isAvailable: boolean;
    }[];
    headerMenu?: PublicMenuItem[];
    footerMenu?: PublicMenuItem[];
    region?: PublicRegion;
    siteName?: string;
    logoPath?: string | null;
    announcementTicker?: string | null;
    ecourtUrl?: string;
    relatedLinks?: { label: string; url: string }[];
    ui?: PublicUiStrings;
    naturalTtsEnabled?: boolean;
};

type PublicLayoutProps = PublicLayoutSharedProps & {
    title?: string;
    description?: string;
    canonical?: string;
    hreflang?: Record<string, string>;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    ogType?: string;
    jsonLd?: Record<string, unknown> | Record<string, unknown>[];
    children: ReactNode;
    /** Konten homepage full-bleed (tanpa max-width wrapper). */
    fullBleed?: boolean;
};

/**
 * Shell layout publik: TopBar, ticker, header sticky, hero, main, footer.
 */
export default function PublicLayout(props: PublicLayoutProps) {
    const { region, children, jsonLd, fullBleed = false } = props;
    const { url } = usePage();
    const currentPath = url.split('?')[0];
    const siteName = props.siteName ?? 'Pengadilan Agama Penajam';
    const hero = region?.hero?.enabled ? (
        <Hero
            {...region.hero}
            variant={fullBleed ? 'home' : 'page'}
            socialLinks={region.hero.socialLinks ?? props.footer?.social_links}
            ui={props.ui?.hero}
        />
    ) : null;

    return (
        <LazyMotion features={domAnimation} strict>
            <Head>
                <link
                    rel="alternate"
                    type="application/rss+xml"
                    title={props.ui?.layout?.rss_title ?? 'RSS Berita'}
                    href="/feed"
                />
            </Head>
            {props.title && (
                <MetaHead
                    title={props.title}
                    description={props.description}
                    canonical={props.canonical}
                    hreflang={props.hreflang}
                    ogTitle={props.ogTitle}
                    ogDescription={props.ogDescription}
                    ogImage={props.ogImage}
                    ogType={props.ogType}
                />
            )}

            {jsonLd && <JsonLd data={jsonLd} />}

            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow"
            >
                {props.ui?.layout?.skip_link ?? 'Lewati ke konten utama'}
            </a>

            <TopBar
                phone={props.footer.phone}
                email={props.footer.email}
                serviceHours={props.footer.service_hours}
            />

            <SiteHeader
                homeUrl={props.homeUrl}
                siteName={siteName}
                logoPath={props.logoPath}
                headerMenu={props.headerMenu}
                localeLinks={props.localeLinks}
                currentPath={currentPath}
                ecourtUrl={props.ecourtUrl}
            />

            <AnnouncementTicker text={props.announcementTicker} />

            {fullBleed ? (
                <main id="main-content">
                    {hero}
                    {(region?.widgets?.beforeContent ?? []).map((w, i) => (
                        <WidgetRenderer key={`bc-${i}`} widget={w} />
                    ))}
                    {children}
                    {(region?.widgets?.afterContent ?? []).length > 0 && (
                        <div
                            data-testid="after-content-widgets"
                            className="bg-[var(--secondary)]"
                        >
                            <div className="mx-auto w-full max-w-7xl space-y-6 px-5 pb-24 sm:px-8 md:pb-28 lg:px-10">
                                {(region?.widgets?.afterContent ?? []).map(
                                    (w, i) => (
                                        <WidgetRenderer
                                            key={`ac-${i}`}
                                            widget={w}
                                        />
                                    ),
                                )}
                            </div>
                        </div>
                    )}
                </main>
            ) : (
                <div
                    className={`mx-auto max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:px-8 ${region?.sidebar?.enabled ? 'md:grid md:grid-cols-[1fr_300px]' : ''}`}
                >
                    <main id="main-content">
                        {hero}
                        {(region?.widgets?.beforeContent ?? []).map((w, i) => (
                            <WidgetRenderer key={`bc-${i}`} widget={w} />
                        ))}
                        {children}
                        {(region?.widgets?.afterContent ?? []).map((w, i) => (
                            <WidgetRenderer key={`ac-${i}`} widget={w} />
                        ))}
                    </main>

                    {region?.sidebar?.enabled && (
                        <aside aria-label="Sidebar" className="space-y-4">
                            {(region?.widgets?.sidebar ?? []).map((w, i) => (
                                <WidgetRenderer key={`sb-${i}`} widget={w} />
                            ))}
                        </aside>
                    )}
                </div>
            )}

            <SiteFooter
                footer={props.footer}
                ui={props.ui?.footer}
                footerMenu={props.footerMenu}
                relatedLinks={props.relatedLinks}
                rating={props.rating}
                widgets={region?.widgets?.footer}
                siteName={siteName}
                currentPath={currentPath}
                ecourtUrl={props.ecourtUrl}
            />

            <WhatsappFloat />
            <FaqChat />
            <AccessibilityToolbar />
            <PublicFlashToaster />
        </LazyMotion>
    );
}
