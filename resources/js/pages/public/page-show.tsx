import { ExternalLink, Scale } from 'lucide-react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import ContactForm from '@/components/public/contact-form';
import { ContentReader } from '@/components/public/content-reader';
import { PageActions } from '@/components/public/page-actions';
import { PageHeader } from '@/components/public/page-header';
import { TableOfContents } from '@/components/public/table-of-contents';
import { TestimonialForm } from '@/components/public/testimonial-form';
import { Testimonials } from '@/components/public/testimonials';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

type PageProp = {
    id: number;
    title: string;
    content?: {
        html?: string;
    } | null;
};

type PageShowProps = PublicLayoutSharedProps & {
    page: PageProp;
    seo: SeoProps;
    jsonLd?: Record<string, unknown> | null;
    templateKey:
        'default' | 'full-width' | 'landing' | 'contact' | 'testimonials';
    testimonials: Array<{
        id: number;
        author_name: string;
        author_title: string | null;
        content: string;
        photo_url: string | null;
    }>;
};

const PROSE =
    'prose prose-neutral dark:prose-invert prose-headings:font-display prose-headings:font-semibold prose-headings:scroll-mt-44 prose-a:text-[var(--brand-forest)] prose-a:underline-offset-4 prose-blockquote:border-l prose-blockquote:border-l-[var(--color-accent-gold)] prose-blockquote:bg-[var(--paper)]/50 prose-blockquote:px-5 prose-blockquote:py-2.5 prose-blockquote:rounded-r-xl prose-img:rounded-2xl prose-img:border prose-img:border-[var(--hairline)] max-w-none';

export default function PageShow(props: PageShowProps) {
    const { page, seo, templateKey, jsonLd, ...layoutProps } = props;

    // Hindari dua <h1>: bila hero aktif dan punya heading, hero yang menyediakan
    // <h1> utama, jadi judul halaman cukup dirender sebagai teks bagi pembaca layar.
    const heroProvidesHeading = Boolean(
        layoutProps.region?.hero?.enabled && layoutProps.region.hero.heading,
    );
    const withToc = templateKey === 'default';
    const templateClasses = {
        default: 'mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8',
        'full-width': 'w-full px-4 py-8 sm:px-6 md:py-12 lg:px-8',
        landing: 'mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8',
        contact: 'mx-auto max-w-4xl px-4 py-8 sm:px-6 md:py-12 lg:px-8',
        testimonials: 'mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8',
    } as const;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd ?? undefined}>
            <article
                data-template={templateKey}
                data-testid="page-show"
                className={cn(templateClasses[templateKey])}
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={page.title}
                    homeUrl={layoutProps.homeUrl}
                />

                {heroProvidesHeading ? (
                    <p className="sr-only">{page.title}</p>
                ) : (
                    <PageHeader
                        title={page.title}
                        size="compact"
                        className="mb-8"
                    >
                        {withToc && (
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-5">
                                <span className="text-xs text-muted-foreground">
                                    Halaman Resmi Pengadilan Agama Penajam
                                </span>
                                <PageActions title={page.title} />
                            </div>
                        )}
                    </PageHeader>
                )}

                {withToc && (
                    <ContentReader
                        title={page.title}
                        html={page.content?.html ?? ''}
                        locale={layoutProps.locale}
                        naturalAvailable={layoutProps.naturalTtsEnabled}
                        strings={layoutProps.ui?.tts}
                        className="mb-8"
                    />
                )}

                {templateKey === 'contact' ? (
                    <ContactForm />
                ) : templateKey === 'testimonials' ? (
                    <div className="space-y-14">
                        <div
                            className={PROSE}
                            dangerouslySetInnerHTML={{
                                __html: page.content?.html ?? '',
                            }}
                        />
                        <Testimonials testimonials={props.testimonials} />
                        <section
                            aria-labelledby="testimonial-form-heading"
                            className="mx-auto max-w-2xl rounded-[1.25rem] border border-[var(--hairline)] bg-card p-7 md:p-9"
                        >
                            <h2
                                id="testimonial-form-heading"
                                className="mb-5 font-display text-2xl font-semibold"
                            >
                                Kirim testimoni
                            </h2>
                            <TestimonialForm />
                        </section>
                    </div>
                ) : withToc ? (
                    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_24rem]">
                        <div
                            id="page-content"
                            className={PROSE}
                            dangerouslySetInnerHTML={{
                                __html: page.content?.html ?? '',
                            }}
                        />
                        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start print:hidden">
                            <TableOfContents containerId="page-content" />
                            <section
                                aria-label="Layanan Pengadilan"
                                className="rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-6 shadow-xs"
                            >
                                <h2 className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-[var(--brand-forest)] uppercase">
                                    <Scale className="size-4" aria-hidden />
                                    Layanan Pengadilan
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Akses cepat ke portal layanan perkara &amp;
                                    hukum.
                                </p>
                                <div className="mt-4 space-y-2">
                                    <a
                                        href="https://sipp.pa-penajam.go.id"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between rounded-xl border border-[var(--hairline)] bg-card px-3.5 py-2.5 text-xs font-medium text-foreground transition-all duration-200 hover:border-[var(--brand-forest)]/40 hover:bg-card/80 hover:text-[var(--brand-forest)]"
                                    >
                                        <span>Informasi Perkara (SIPP)</span>
                                        <ExternalLink
                                            className="size-3.5 text-muted-foreground"
                                            aria-hidden
                                        />
                                    </a>
                                    <a
                                        href="https://ecourt.mahkamahagung.go.id"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between rounded-xl border border-[var(--hairline)] bg-card px-3.5 py-2.5 text-xs font-medium text-foreground transition-all duration-200 hover:border-[var(--brand-forest)]/40 hover:bg-card/80 hover:text-[var(--brand-forest)]"
                                    >
                                        <span>
                                            Pendaftaran Online (E-Court)
                                        </span>
                                        <ExternalLink
                                            className="size-3.5 text-muted-foreground"
                                            aria-hidden
                                        />
                                    </a>
                                    <a
                                        href="https://gugatanmandiri.badilag.net/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between rounded-xl border border-[var(--hairline)] bg-card px-3.5 py-2.5 text-xs font-medium text-foreground transition-all duration-200 hover:border-[var(--brand-forest)]/40 hover:bg-card/80 hover:text-[var(--brand-forest)]"
                                    >
                                        <span>Gugatan Mandiri Badilag</span>
                                        <ExternalLink
                                            className="size-3.5 text-muted-foreground"
                                            aria-hidden
                                        />
                                    </a>
                                    <a
                                        href="https://siwas.mahkamahagung.go.id"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-between rounded-xl border border-[var(--hairline)] bg-card px-3.5 py-2.5 text-xs font-medium text-foreground transition-all duration-200 hover:border-[var(--brand-forest)]/40 hover:bg-card/80 hover:text-[var(--brand-forest)]"
                                    >
                                        <span>Pengaduan Publik (SIWAS)</span>
                                        <ExternalLink
                                            className="size-3.5 text-muted-foreground"
                                            aria-hidden
                                        />
                                    </a>
                                </div>
                            </section>
                        </aside>
                    </div>
                ) : (
                    <div
                        className={PROSE}
                        dangerouslySetInnerHTML={{
                            __html: page.content?.html ?? '',
                        }}
                    />
                )}
            </article>
        </PublicLayout>
    );
}
