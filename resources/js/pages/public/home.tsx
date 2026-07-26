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

type SectionText = {
    eyebrow?: string | null;
    title?: string | null;
    subtitle?: string | null;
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
    sectionTexts?: Record<string, SectionText>;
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
        direktoriPutusanUrl,
        seo,
        jsonLd,
        ...layoutProps
    } = props;

    const text = (key: string, field: keyof SectionText, fallback: string) =>
        sectionTexts[key]?.[field] || fallback;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd} fullBleed>
            {/* 1. Layanan prioritas — bertumpuk di atas hero */}
            <QuickAccess
                items={quickAccess}
                eyebrow={text('quick_access', 'eyebrow', 'Layanan Publik')}
                title={text(
                    'quick_access',
                    'title',
                    'Mulai dari layanan yang paling sering dicari',
                )}
                subtitle={text(
                    'quick_access',
                    'subtitle',
                    'Empat kanal utama untuk pencari keadilan, ditambah tautan cepat ke layanan lainnya.',
                )}
            />

            {/* 2. Pita ragam layanan sebagai transisi */}
            <ServiceMarquee items={marqueeItems} />

            {/* 3. Ruang informasi editorial */}
            <Section tone="paper" space="md" labelledBy="news-heading">
                <NewsSection
                    latestPosts={latestPosts}
                    announcements={announcements}
                    panggilanSidang={panggilanSidang}
                    eyebrow={text('news', 'eyebrow', 'Ruang Informasi')}
                    title={text('news', 'title', 'Kabar & informasi resmi')}
                    subtitle={text(
                        'news',
                        'subtitle',
                        'Berita, pengumuman, dan panggilan sidang Pengadilan Agama Penajam.',
                    )}
                />
            </Section>

            {/* 4. Band statistik */}
            <Section tone="forest" space="md" motif labelledBy="stats-heading">
                <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
                    <SectionHeading
                        id="stats-heading"
                        title={text(
                            'stats',
                            'title',
                            'Kinerja penanganan perkara',
                        )}
                        subtitle={text(
                            'stats',
                            'subtitle',
                            'Angka yang kami buka untuk publik sebagai bentuk akuntabilitas pelayanan.',
                        )}
                        eyebrow={text('stats', 'eyebrow', 'Statistik')}
                        tone="light"
                        className="mb-0"
                    />
                    <StatsCounter stats={stats} />
                </div>
            </Section>

            {/* 5. Transparansi perkara & jadwal sidang */}
            <LiveInfoCards
                items={liveInfo}
                eyebrow={text('live_info', 'eyebrow', 'Transparansi')}
                title={text(
                    'live_info',
                    'title',
                    'Pantau perkara & jadwal sidang secara terbuka',
                )}
                subtitle={text(
                    'live_info',
                    'subtitle',
                    'Transparansi proses peradilan melalui sistem informasi resmi Mahkamah Agung RI.',
                )}
            />

            {/* 6. Jam pelayanan + agenda */}
            <HoursAgenda
                serviceHours={serviceHours}
                serviceHoursNote={serviceHoursNote}
                agenda={agenda}
                eyebrow={text('hours_agenda', 'eyebrow', 'Operasional')}
                title={text(
                    'hours_agenda',
                    'title',
                    'Jam pelayanan & agenda kegiatan',
                )}
                subtitle={text(
                    'hours_agenda',
                    'subtitle',
                    'Rencanakan kunjungan Anda dan ikuti kegiatan resmi pengadilan.',
                )}
            />

            {/* 7. Direktori putusan */}
            <CtaBanner href={direktoriPutusanUrl} />

            {/* 8. Format dokumen */}
            <DocumentDownloads
                documents={documents}
                eyebrow={text('documents', 'eyebrow', 'Administrasi')}
                title={text(
                    'documents',
                    'title',
                    'Unduh format berkas permohonan',
                )}
                subtitle={text(
                    'documents',
                    'subtitle',
                    'Siapkan berkas sebelum datang ke pengadilan. Semua format tersedia gratis.',
                )}
            />

            {/* 9. Inovasi layanan */}
            <Section tone="white" space="md" labelledBy="innovations-heading">
                <SectionHeading
                    id="innovations-heading"
                    title={text(
                        'innovations',
                        'title',
                        'Inovasi & aplikasi pendukung layanan',
                    )}
                    subtitle={text(
                        'innovations',
                        'subtitle',
                        'Layanan digital yang kami kembangkan untuk mempermudah pencari keadilan.',
                    )}
                    eyebrow={text('innovations', 'eyebrow', 'Inovasi')}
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
                    title={text(
                        'integrity',
                        'title',
                        'Zona Integritas menuju WBK & WBBM',
                    )}
                    subtitle={text(
                        'integrity',
                        'subtitle',
                        'Dokumen, komitmen, dan area pembangunan Zona Integritas yang dapat diakses publik.',
                    )}
                    eyebrow={text('integrity', 'eyebrow', 'Integritas')}
                />
                <IntegrityZones integrityZones={integrityZones} />
            </Section>

            {/* 11. Penghargaan */}
            <Section tone="forest" space="md" motif labelledBy="awards-heading">
                <SectionHeading
                    id="awards-heading"
                    title={text(
                        'awards',
                        'title',
                        'Predikat & penghargaan',
                    )}
                    subtitle={text(
                        'awards',
                        'subtitle',
                        'Capaian dan apresiasi atas komitmen pelayanan Pengadilan Agama Penajam.',
                    )}
                    eyebrow={text('awards', 'eyebrow', 'Prestasi')}
                    tone="light"
                />
                <AwardsShowcase awards={awards} />
            </Section>

            {/* 12. Survei layanan */}
            <SurveyWidget
                survey={survey}
                eyebrow={text('survey', 'eyebrow', 'Survei Layanan')}
                title={text(
                    'survey',
                    'title',
                    'Suara masyarakat atas layanan kami',
                )}
                subtitle={sectionTexts.survey?.subtitle}
            />
        </PublicLayout>
    );
}
