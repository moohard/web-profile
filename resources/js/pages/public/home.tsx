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
import { QuickAccess } from '@/components/public/home/quick-access';
import { SectionHeading } from '@/components/public/home/section-heading';
import type { ServiceHourRow } from '@/components/public/home/service-hours';
import { ServiceMarquee } from '@/components/public/home/service-marquee';
import { StatsCounter } from '@/components/public/home/stats-counter';
import { SurveyWidget } from '@/components/public/home/survey-widget';
import type { SurveyData } from '@/components/public/home/survey-widget';
import type { SeoProps } from '@/components/seo/meta-head';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';
import PublicLayout from '@/layouts/public-layout';

type HomePost = {
    id: number | string;
    title: string;
    url: string;
    excerpt?: string | null;
    published_at?: string | null;
    featured?: boolean | null;
};

type AwardItem = {
    id: number | string;
    title: string;
    description?: string | null;
    image_path?: string | null;
    year?: number | null;
    link?: string | null;
};

type InnovationItem = {
    id: number | string;
    title: string;
    icon: string;
    link?: string | null;
};

type IntegrityZoneItem = {
    id: number | string;
    title: string;
    image_path?: string | null;
    link?: string | null;
};

type Stats = {
    perkaraMasuk: number;
    perkaraPutus: number;
    sidangHariIni: number;
    kunjunganWebsite: number;
};

type HomeProps = PublicLayoutSharedProps & {
    latestPosts: HomePost[];
    announcements: HomePost[];
    panggilanSidang: HomePost[];
    stats: Stats;
    awards: AwardItem[];
    innovations: InnovationItem[];
    integrityZones: IntegrityZoneItem[];
    documents: DocumentItem[];
    liveInfo: LiveInfoItem[];
    agenda: AgendaItem[];
    serviceHours: ServiceHourRow[];
    serviceHoursNote?: string | null;
    survey: SurveyData | null;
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
        agenda,
        serviceHours,
        serviceHoursNote,
        survey,
        direktoriPutusanUrl,
        seo,
        jsonLd,
        ...layoutProps
    } = props;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd} fullBleed>
            <QuickAccess />
            <ServiceMarquee />
            <DocumentDownloads documents={documents} />
            <LiveInfoCards items={liveInfo} />
            <CtaBanner href={direktoriPutusanUrl} />
            <HoursAgenda
                serviceHours={serviceHours}
                serviceHoursNote={serviceHoursNote}
                agenda={agenda}
            />
            <NewsSection
                latestPosts={latestPosts}
                announcements={announcements}
                panggilanSidang={panggilanSidang}
            />
            <div className="relative overflow-hidden">
                <AnimatedGridPattern className="opacity-40" />
                <StatsCounter stats={stats} className="relative z-10" />
            </div>
            <SurveyWidget survey={survey} />
            <section
                className="py-12 md:py-16"
                aria-labelledby="awards-heading"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <SectionHeading
                        id="awards-heading"
                        title="Predikat & Penghargaan"
                        subtitle="Capaian dan apresiasi Pengadilan Agama Penajam."
                        align="center"
                        eyebrow="Prestasi"
                    />
                    <AwardsShowcase awards={awards} />
                </div>
            </section>
            <section
                className="bg-muted/40 py-12 md:py-16"
                aria-labelledby="integrity-heading"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <SectionHeading
                        id="integrity-heading"
                        title="Zona Integritas"
                        subtitle="Dokumen dan area pembangunan Zona Integritas menuju WBK/WBBM."
                        align="center"
                        eyebrow="Integritas"
                    />
                    <IntegrityZones integrityZones={integrityZones} />
                </div>
            </section>
            <section
                className="py-12 md:py-16"
                aria-labelledby="innovations-heading"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <SectionHeading
                        id="innovations-heading"
                        title="Inovasi & Aplikasi"
                        subtitle="Layanan digital dan inovasi pendukung pelayanan publik."
                        align="center"
                        eyebrow="Inovasi"
                    />
                    <Innovations innovations={innovations} />
                </div>
            </section>
        </PublicLayout>
    );
}
