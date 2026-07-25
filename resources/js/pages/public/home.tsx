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
import type { QuickAccessItem } from '@/components/public/home/quick-access-items';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import type { ServiceHourRow } from '@/components/public/home/service-hours';
import { ServiceMarquee } from '@/components/public/home/service-marquee';
import { StatsCounter } from '@/components/public/home/stats-counter';
import { SurveyWidget } from '@/components/public/home/survey-widget';
import type { SurveyData } from '@/components/public/home/survey-widget';
import type { SeoProps } from '@/components/seo/meta-head';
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
    quickAccess: QuickAccessItem[];
    marqueeItems: string[];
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
        quickAccess,
        marqueeItems,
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
            {/* 1. Layanan prioritas — bertumpuk di atas hero */}
            <QuickAccess items={quickAccess} />

            {/* 2. Pita ragam layanan sebagai transisi */}
            <ServiceMarquee items={marqueeItems} />

            {/* 3. Ruang informasi editorial */}
            <Section tone="paper" space="md" labelledBy="news-heading">
                <NewsSection
                    latestPosts={latestPosts}
                    announcements={announcements}
                    panggilanSidang={panggilanSidang}
                />
            </Section>

            {/* 4. Band statistik */}
            <Section tone="forest" space="md" motif labelledBy="stats-heading">
                <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
                    <SectionHeading
                        id="stats-heading"
                        title="Kinerja penanganan perkara"
                        subtitle="Angka yang kami buka untuk publik sebagai bentuk akuntabilitas pelayanan."
                        eyebrow="Statistik"
                        tone="light"
                        className="mb-0"
                    />
                    <StatsCounter stats={stats} />
                </div>
            </Section>

            {/* 5. Transparansi perkara & jadwal sidang */}
            <LiveInfoCards items={liveInfo} />

            {/* 6. Jam pelayanan + agenda */}
            <HoursAgenda
                serviceHours={serviceHours}
                serviceHoursNote={serviceHoursNote}
                agenda={agenda}
            />

            {/* 7. Direktori putusan */}
            <CtaBanner href={direktoriPutusanUrl} />

            {/* 8. Format dokumen */}
            <DocumentDownloads documents={documents} />

            {/* 9. Inovasi layanan */}
            <Section tone="white" space="md" labelledBy="innovations-heading">
                <SectionHeading
                    id="innovations-heading"
                    title="Inovasi & aplikasi pendukung layanan"
                    subtitle="Layanan digital yang kami kembangkan untuk mempermudah pencari keadilan."
                    eyebrow="Inovasi"
                />
                <Innovations innovations={innovations} />
            </Section>

            {/* 10. Zona integritas */}
            <Section
                tone="paper"
                space="md"
                motif
                labelledBy="integrity-heading"
            >
                <SectionHeading
                    id="integrity-heading"
                    title="Zona Integritas menuju WBK & WBBM"
                    subtitle="Dokumen, komitmen, dan area pembangunan Zona Integritas yang dapat diakses publik."
                    eyebrow="Integritas"
                />
                <IntegrityZones integrityZones={integrityZones} />
            </Section>

            {/* 11. Penghargaan */}
            <Section tone="forest" space="md" motif labelledBy="awards-heading">
                <SectionHeading
                    id="awards-heading"
                    title="Predikat & penghargaan"
                    subtitle="Capaian dan apresiasi atas komitmen pelayanan Pengadilan Agama Penajam."
                    eyebrow="Prestasi"
                    tone="light"
                />
                <AwardsShowcase awards={awards} />
            </Section>

            {/* 12. Survei layanan */}
            <SurveyWidget survey={survey} />
        </PublicLayout>
    );
}
