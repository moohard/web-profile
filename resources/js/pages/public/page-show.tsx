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
    'prose prose-neutral dark:prose-invert prose-headings:font-display prose-headings:font-semibold prose-headings:scroll-mt-44 prose-a:text-[var(--brand-forest)] prose-blockquote:border-l-[var(--color-accent-gold)] prose-img:rounded-2xl max-w-none';

export default function PageShow(props: PageShowProps) {
    const { page, seo, templateKey, jsonLd, ...layoutProps } = props;

    // Hindari dua <h1>: bila hero aktif dan punya heading, hero yang menyediakan
    // <h1> utama, jadi judul halaman cukup dirender sebagai teks bagi pembaca layar.
    const heroProvidesHeading = Boolean(
        layoutProps.region?.hero?.enabled && layoutProps.region.hero.heading,
    );
    const withToc = templateKey === 'default';
    const templateClasses = {
        default: 'mx-auto max-w-5xl px-1 py-10 md:py-14',
        'full-width': 'w-full px-1 py-10 md:py-14',
        landing: 'mx-auto max-w-5xl px-1 py-12 md:py-16',
        contact: 'mx-auto max-w-3xl px-1 py-10 md:py-14',
        testimonials: 'mx-auto max-w-5xl px-1 py-10 md:py-14',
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
                    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14">
                        <div
                            id="page-content"
                            className={PROSE}
                            dangerouslySetInnerHTML={{
                                __html: page.content?.html ?? '',
                            }}
                        />
                        <aside className="order-first lg:order-last">
                            <TableOfContents containerId="page-content" />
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
