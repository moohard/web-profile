import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { EmptyState } from '@/components/public/empty-state';
import { PageHeader } from '@/components/public/page-header';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';

type GalleryImage = {
    id: number;
    path: string;
    caption: string | null;
};

type Props = PublicLayoutSharedProps & {
    gallery: {
        slug: string;
        title: string;
        description: string | null;
        images: GalleryImage[];
    };
    archiveUrl: string;
    seo: SeoProps;
};

export default function GalleryShow(props: Props) {
    const { gallery, archiveUrl, seo, ...layoutProps } = props;
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const total = gallery.images.length;

    const close = useCallback(() => setActiveIndex(null), []);
    const next = useCallback(
        () =>
            setActiveIndex((index) =>
                index === null ? null : (index + 1) % total,
            ),
        [total],
    );
    const prev = useCallback(
        () =>
            setActiveIndex((index) =>
                index === null ? null : (index - 1 + total) % total,
            ),
        [total],
    );

    useEffect(() => {
        if (activeIndex === null) {
            return;
        }

        function onKey(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                close();
            }

            if (event.key === 'ArrowRight') {
                next();
            }

            if (event.key === 'ArrowLeft') {
                prev();
            }
        }

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [activeIndex, close, next, prev]);

    const active = activeIndex === null ? null : gallery.images[activeIndex];

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <section
                className="space-y-10 py-10 md:py-14"
                data-testid="gallery-show"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={gallery.title}
                    parent={{ label: 'Galeri', url: archiveUrl }}
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow="Album foto"
                    title={gallery.title}
                    subtitle={gallery.description ?? undefined}
                    className="max-w-3xl"
                />

                {total === 0 ? (
                    <EmptyState
                        icon={Images}
                        title="Album masih kosong"
                        description="Foto akan ditampilkan setelah diunggah oleh admin."
                    />
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {gallery.images.map((image, index) => (
                            <Reveal
                                key={image.id}
                                delay={Math.min(0.04 * index, 0.3)}
                            >
                                <button
                                    type="button"
                                    onClick={() => setActiveIndex(index)}
                                    data-testid={`gallery-image-${image.id}`}
                                    className="group block w-full overflow-hidden rounded-2xl border border-[var(--hairline)] bg-card text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <img
                                        src={image.path}
                                        alt={image.caption ?? gallery.title}
                                        loading="lazy"
                                        className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                    />
                                    {image.caption && (
                                        <span className="block px-4 py-3 text-sm text-muted-foreground">
                                            {image.caption}
                                        </span>
                                    )}
                                </button>
                            </Reveal>
                        ))}
                    </div>
                )}

                <Link
                    href={archiveUrl}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-forest)]"
                    data-testid="gallery-back-link"
                >
                    <ChevronLeft className="size-4" />
                    Kembali ke daftar galeri
                </Link>
            </section>

            {active && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={active.caption ?? gallery.title}
                    data-testid="gallery-lightbox"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
                    onClick={close}
                >
                    <button
                        type="button"
                        onClick={close}
                        aria-label="Tutup"
                        data-testid="gallery-lightbox-close"
                        className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
                    >
                        <X className="size-5" />
                    </button>
                    {total > 1 && (
                        <>
                            <button
                                type="button"
                                aria-label="Foto sebelumnya"
                                data-testid="gallery-lightbox-prev"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    prev();
                                }}
                                className="absolute left-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
                            >
                                <ChevronLeft className="size-6" />
                            </button>
                            <button
                                type="button"
                                aria-label="Foto berikutnya"
                                data-testid="gallery-lightbox-next"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    next();
                                }}
                                className="absolute right-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
                            >
                                <ChevronRight className="size-6" />
                            </button>
                        </>
                    )}
                    <figure
                        className="max-h-full max-w-4xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <img
                            src={active.path}
                            alt={active.caption ?? gallery.title}
                            className="max-h-[78vh] w-auto rounded-xl object-contain"
                        />
                        <figcaption className="mt-3 text-center text-sm text-white/80">
                            {active.caption ??
                                `${(activeIndex ?? 0) + 1} dari ${total}`}
                        </figcaption>
                    </figure>
                </div>
            )}
        </PublicLayout>
    );
}
