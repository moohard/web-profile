import type { AgendaItem } from '@/components/public/home/agenda-section';
import { AwardsShowcase } from '@/components/public/home/awards-showcase';
import { CtaBanner } from '@/components/public/home/cta-banner';
import { DocumentDownloads } from '@/components/public/home/document-downloads';
import type { DocumentItem } from '@/components/public/home/document-downloads';
import { HoursAgenda } from '@/components/public/home/hours-agenda';
import { Innovations } from '@/components/public/home/innovations';
import { IntegrityZones } from '@/components/public/home/integrity-zones';
import { LiveInfoCards } from '@/components/public/home/live-info-cards';
import type { LiveInfoItem } from '@/components/public/home/live-info-cards';
import { NewsSection } from '@/components/public/home/news-section';
import type { PostItem } from '@/components/public/home/news-section';
import { QuickAccess } from '@/components/public/home/quick-access';
import type { QuickAccessItem } from '@/components/public/home/quick-access-items';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import type { ServiceHourRow } from '@/components/public/home/service-hours';
import { ServiceMarquee } from '@/components/public/home/service-marquee';
import { StatsCounter } from '@/components/public/home/stats-counter';
import { SurveyWidget } from '@/components/public/home/survey-widget';
import type { SurveyData } from '@/components/public/home/survey-widget';
import type { SeoProps } from '@/components/seo/meta-head';
import type {
    HeroBannerItem,
    PublicLayoutSharedProps,
} from '@/layouts/public-layout';
import PublicLayout from '@/layouts/public-layout';
import type { PublicUiStrings } from '@/types/public-ui-strings';

/** Alias tipe item berita — bentuknya sama dengan yang dirender NewsSection. */
type HomePost = PostItem;

type AwardItem = {
    id: number;
    title: string;
    description?: string | null;
    image_path?: string | null;
    year?: number | null;
    link?: string | null;
    sort_order?: number;
};

type InnovationItem = {
    id: number;
    title: string;
    icon: string;
    link: string;
    sort_order?: number;
};

type IntegrityZoneItem = {
    id: number;
    title: string;
    image_path?: string | null;
    link?: string | null;
    sort_order?: number;
};

type Stats = {
    perkaraMasuk: number;
    perkaraPutus: number;
    sidangHariIni: number;
    kunjunganWebsite: number;
};

type SectionText = {
    eyebrow?: string | null;
    title?: string | null;
    subtitle?: string | null;
};

type HomeProps = PublicLayoutSharedProps & {
    banners?: HeroBannerItem[];
    latestPosts: HomePost[];
    announcements: HomePost[];
    panggilanSidang: HomePost[];
    stats: Stats;
    awards: AwardItem[];
    innovations: InnovationItem[];
    integrityZones: IntegrityZoneItem[];
    documents: DocumentItem[];
    liveInfo: LiveInfoItem[];
    quickAccess: QuickAccessItem[];
    marqueeItems: string[];
    agenda: AgendaItem[];
    serviceHours: ServiceHourRow[];
    serviceHoursNote?: string | null;
    survey: SurveyData | null;
    sectionTexts?: Record<string, SectionText>;
    ctaBanner?: {
        title?: string | null;
        description?: string | null;
        ctaLabel?: string | null;
        href?: string | null;
    };
    direktoriPutusanUrl?: string;
    seo: SeoProps;
    jsonLd?: Record<string, unknown>;
};

export default function PublicHome(props: HomeProps) {
    const {
        latestPosts,
        announcements,
        panggilanSidang,
        stats,
        awards,
        innovations,
        integrityZones,
        documents,
        liveInfo,
        quickAccess,
        marqueeItems,
        agenda,
        serviceHours,
        serviceHoursNote,
        survey,
        sectionTexts = {},
        ctaBanner,
        direktoriPutusanUrl,
        seo,
        jsonLd,
        ...layoutProps
    } = props;

    const homeUi = layoutProps.ui?.home;

    const text = (
        key: string,
        field: keyof SectionText,
        uiKey: keyof NonNullable<PublicUiStrings['home']>,
    ) => sectionTexts[key]?.[field] || homeUi?.[uiKey] || '';

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd} fullBleed>
            {/* 1. Layanan prioritas — bertumpuk di atas hero */}
            <QuickAccess
                items={quickAccess}
                eyebrow={text(
                    'quick_access',
                    'eyebrow',
                    'quick_access_eyebrow',
                )}
                title={text('quick_access', 'title', 'quick_access_title')}
                subtitle={text(
                    'quick_access',
                    'subtitle',
                    'quick_access_subtitle',
                )}
            />

            {/* 2. Inovasi layanan — tepat di bawah layanan yang paling dicari */}
            <Section tone="paper" space="md" labelledBy="innovations-heading">
                <SectionHeading
                    id="innovations-heading"
                    title={text('innovations', 'title', 'innovations_title')}
                    subtitle={text(
                        'innovations',
                        'subtitle',
                        'innovations_subtitle',
                    )}
                    eyebrow={text(
                        'innovations',
                        'eyebrow',
                        'innovations_eyebrow',
                    )}
                />
                <Innovations innovations={innovations} />
            </Section>

            {/* 3. Pita ragam layanan sebagai transisi */}
            <ServiceMarquee items={marqueeItems} ui={layoutProps.ui?.marquee} />

            {/* 4. Ruang informasi editorial */}
            <Section tone="white" space="md" labelledBy="news-heading">
                <NewsSection
                    latestPosts={latestPosts}
                    announcements={announcements}
                    panggilanSidang={panggilanSidang}
                    eyebrow={text('news', 'eyebrow', 'news_eyebrow')}
                    title={text('news', 'title', 'news_title')}
                    subtitle={text('news', 'subtitle', 'news_subtitle')}
                />
            </Section>

            {/* 5. Band statistik */}
            <Section tone="forest" space="md" motif labelledBy="stats-heading">
                <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
                    <SectionHeading
                        id="stats-heading"
                        title={text('stats', 'title', 'stats_title')}
                        subtitle={text('stats', 'subtitle', 'stats_subtitle')}
                        eyebrow={text('stats', 'eyebrow', 'stats_eyebrow')}
                        tone="light"
                        className="mb-0"
                    />
                    <StatsCounter stats={stats} ui={layoutProps.ui?.stats} />
                </div>
            </Section>

            {/* 6. Transparansi perkara & jadwal sidang */}
            <LiveInfoCards
                items={liveInfo}
                eyebrow={text('live_info', 'eyebrow', 'live_info_eyebrow')}
                title={text('live_info', 'title', 'live_info_title')}
                subtitle={text('live_info', 'subtitle', 'live_info_subtitle')}
            />

            {/* 7. Jam pelayanan + agenda */}
            <HoursAgenda
                serviceHours={serviceHours}
                serviceHoursNote={serviceHoursNote}
                agenda={agenda}
                eyebrow={text(
                    'hours_agenda',
                    'eyebrow',
                    'hours_agenda_eyebrow',
                )}
                title={text('hours_agenda', 'title', 'hours_agenda_title')}
                subtitle={text(
                    'hours_agenda',
                    'subtitle',
                    'hours_agenda_subtitle',
                )}
            />

            {/* 8. Direktori putusan */}
            <CtaBanner
                ui={layoutProps.ui?.cta}
                title={ctaBanner?.title ?? undefined}
                description={ctaBanner?.description ?? undefined}
                ctaLabel={ctaBanner?.ctaLabel ?? undefined}
                href={ctaBanner?.href ?? direktoriPutusanUrl}
            />

            {/* 9. Format dokumen */}
            <DocumentDownloads
                documents={documents}
                eyebrow={text('documents', 'eyebrow', 'documents_eyebrow')}
                title={text('documents', 'title', 'documents_title')}
                subtitle={text('documents', 'subtitle', 'documents_subtitle')}
            />

            {/* 10. Zona integritas */}
            <Section
                tone="paper"
                space="md"
                motif
                labelledBy="integrity-heading"
            >
                <SectionHeading
                    id="integrity-heading"
                    title={text('integrity', 'title', 'integrity_title')}
                    subtitle={text(
                        'integrity',
                        'subtitle',
                        'integrity_subtitle',
                    )}
                    eyebrow={text('integrity', 'eyebrow', 'integrity_eyebrow')}
                />
                <IntegrityZones integrityZones={integrityZones} />
            </Section>

            {/* 11. Penghargaan */}
            <Section tone="forest" space="md" motif labelledBy="awards-heading">
                <SectionHeading
                    id="awards-heading"
                    title={text('awards', 'title', 'awards_title')}
                    subtitle={text('awards', 'subtitle', 'awards_subtitle')}
                    eyebrow={text('awards', 'eyebrow', 'awards_eyebrow')}
                    tone="light"
                />
                <AwardsShowcase awards={awards} />
            </Section>

            {/* 12. Survei layanan */}
            <SurveyWidget
                ui={layoutProps.ui?.survey}
                survey={survey}
                eyebrow={text('survey', 'eyebrow', 'survey_eyebrow')}
                title={text('survey', 'title', 'survey_title')}
                subtitle={sectionTexts.survey?.subtitle}
            />
        </PublicLayout>
    );
}
