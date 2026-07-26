import { Link } from '@inertiajs/react';
import { Images } from 'lucide-react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { EmptyState } from '@/components/public/empty-state';
import { PageHeader } from '@/components/public/page-header';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';

type GalleryCard = {
    id: number;
    slug: string;
    title: string;
    description: string | null;
    url: string;
    cover: string | null;
    imageCount: number;
};

type Props = PublicLayoutSharedProps & {
    galleries: GalleryCard[];
    seo: SeoProps;
};

export default function GalleryArchive(props: Props) {
    const { galleries, seo, ...layoutProps } = props;

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <section
                className="space-y-12 py-10 md:py-14"
                data-testid="gallery-archive"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title="Galeri"
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow="Dokumentasi"
                    title="Galeri Kegiatan"
                    subtitle="Kumpulan foto kegiatan, layanan, dan agenda resmi."
                    className="max-w-3xl"
                />

                {galleries.length === 0 ? (
                    <EmptyState
                        icon={Images}
                        title="Belum ada galeri"
                        description="Album foto yang dipublikasikan akan tampil di halaman ini."
                    />
                ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {galleries.map((gallery, index) => (
                            <Reveal
                                key={gallery.id}
                                delay={Math.min(0.05 * index, 0.3)}
                                className="h-full"
                            >
                                <Link
                                    href={gallery.url}
                                    data-testid={`gallery-card-${gallery.slug}`}
                                    className="group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-card transition-all duration-500 outline-none hover:-translate-y-1 hover:border-[var(--brand-forest)]/30 hover:shadow-[0_26px_54px_-34px_rgba(16,40,24,0.4)] focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    {gallery.cover ? (
                                        <img
                                            src={gallery.cover}
                                            alt={gallery.title}
                                            loading="lazy"
                                            className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div
                                            className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--brand-forest-deep)]"
                                            aria-hidden="true"
                                        >
                                            <span className="motif-geometric absolute inset-0 opacity-[0.12]" />
                                        </div>
                                    )}
                                    <div className="flex flex-1 flex-col p-6">
                                        <span className="text-xs font-semibold tracking-[0.18em] text-[var(--brand-gold,#b8862a)] uppercase">
                                            {gallery.imageCount} foto
                                        </span>
                                        <h2 className="mt-3 font-display text-xl leading-snug font-semibold transition-colors group-hover:text-[var(--brand-forest)]">
                                            {gallery.title}
                                        </h2>
                                        {gallery.description && (
                                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                                                {gallery.description}
                                            </p>
                                        )}
                                    </div>
                                </Link>
                            </Reveal>
                        ))}
                    </div>
                )}
            </section>
        </PublicLayout>
    );
}
