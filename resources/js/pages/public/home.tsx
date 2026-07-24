import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';
import type { SeoProps } from '@/components/seo/meta-head';
import { QuickAccess } from '@/components/public/home/quick-access';
import { ServiceMarquee } from '@/components/public/home/service-marquee';
import { AwardsShowcase } from '@/components/public/home/awards-showcase';
import { NewsSection } from '@/components/public/home/news-section';
import { StatsCounter } from '@/components/public/home/stats-counter';
import { IntegrityZones } from '@/components/public/home/integrity-zones';
import { Innovations } from '@/components/public/home/innovations';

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
        seo,
        jsonLd,
        ...layoutProps
    } = props;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd}>
            <QuickAccess />
            <ServiceMarquee />
            <AwardsShowcase awards={awards} />
            <NewsSection
                latestPosts={latestPosts}
                announcements={announcements}
                panggilanSidang={panggilanSidang}
            />
            <StatsCounter stats={stats} />
            <IntegrityZones integrityZones={integrityZones} />
            <Innovations innovations={innovations} />
        </PublicLayout>
    );
}
