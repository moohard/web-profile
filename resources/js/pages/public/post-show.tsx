import { Link } from '@inertiajs/react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { ContentReader } from '@/components/public/content-reader';
import { PageActions } from '@/components/public/page-actions';
import { PageHeader } from '@/components/public/page-header';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';

type FeaturedImage = {
    src: string;
    srcset: string;
    alt: string;
};

type PostProp = {
    id: number;
    slug: string;
    title: string;
    body: string | null;
    published_at: string | null;
    featured: FeaturedImage | null;
    category: { id: number; name: string; url?: string } | null;
    tags: { id: number; name: string; url?: string }[];
};

type SeoProp = {
    title: string;
    description?: string;
    canonical?: string;
    hreflang?: Record<string, string>;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    ogType?: string;
};

type PostShowProps = PublicLayoutSharedProps & {
    post: PostProp;
    contentType: { slug: string; name: string };
    seo: SeoProp;
    jsonLd?: Record<string, unknown>;
};

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
    }).format(new Date(value));
}

export default function PostShow(props: PostShowProps) {
    const { post, contentType, seo, jsonLd, ...layoutProps } = props;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd}>
            <article
                className="mx-auto max-w-3xl py-10 md:py-14"
                data-testid="post-show"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={post.title}
                    parent={{
                        label: contentType.name,
                        url: `/${contentType.slug}`,
                    }}
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow={
                        <>
                            {contentType.name}
                            {post.category &&
                                (post.category.url ? (
                                    <Link
                                        href={post.category.url}
                                        data-testid="post-category-link"
                                        className="text-muted-foreground normal-case hover:text-[var(--brand-forest)]"
                                    >
                                        · {post.category.name}
                                    </Link>
                                ) : (
                                    <span className="text-muted-foreground normal-case">
                                        · {post.category.name}
                                    </span>
                                ))}
                        </>
                    }
                    title={post.title}
                    size="compact"
                >
                    {formatDate(post.published_at) && (
                        <time
                            dateTime={post.published_at ?? ''}
                            className="mt-5 block border-b border-[var(--hairline)] pb-6 text-sm text-muted-foreground"
                        >
                            Dipublikasikan {formatDate(post.published_at)}
                        </time>
                    )}
                </PageHeader>

                {/* Hero Thumbnail Canvas */}
                {post.featured ? (
                    <figure className="relative my-8 overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-muted shadow-sm">
                        <img
                            src={post.featured.src}
                            srcSet={post.featured.srcset || undefined}
                            sizes="(min-width: 1024px) 768px, 100vw"
                            alt={post.featured.alt || post.title}
                            className="aspect-[16/9] w-full object-cover md:aspect-[21/9]"
                        />
                        {post.featured.alt && (
                            <figcaption className="flex items-center gap-2 border-t border-[var(--hairline)] bg-card/95 px-4 py-2 text-xs text-muted-foreground backdrop-blur-xs">
                                <span
                                    className="size-1.5 shrink-0 rounded-full bg-[var(--color-accent-gold)]"
                                    aria-hidden="true"
                                />
                                <span className="truncate">
                                    {post.featured.alt}
                                </span>
                            </figcaption>
                        )}
                    </figure>
                ) : (
                    <figure className="relative my-8 overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-gradient-to-br from-[var(--brand-forest-deep)] via-[var(--brand-forest)] to-[#11301e] p-7 text-white shadow-sm md:p-10">
                        <div
                            aria-hidden="true"
                            className="motif-geometric pointer-events-none absolute inset-0 opacity-10"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-20 -right-16 size-60 rounded-full bg-[var(--color-accent-gold)]/15 blur-3xl"
                        />
                        <div className="relative z-10 flex flex-col justify-between gap-6 md:min-h-[140px]">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-white/90 uppercase backdrop-blur-md">
                                    {contentType.name}
                                </span>
                                {post.category && (
                                    <span className="text-xs font-medium text-white/70">
                                        · {post.category.name}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-end justify-between gap-4">
                                <p className="font-display text-base font-medium text-white/90 italic md:text-lg">
                                    Pengadilan Agama Penajam · Integritas &amp;
                                    Pelayanan Prima
                                </p>
                            </div>
                        </div>
                    </figure>
                )}

                <PageActions title={post.title} className="mt-6" />
                <ContentReader
                    title={post.title}
                    html={post.body ?? ''}
                    locale={layoutProps.locale}
                    naturalAvailable={layoutProps.naturalTtsEnabled}
                    strings={layoutProps.ui?.tts}
                />

                <div
                    className="prose mt-10 max-w-none prose-neutral dark:prose-invert prose-headings:scroll-mt-28 prose-headings:font-display prose-headings:font-semibold prose-a:text-[var(--brand-forest)] prose-a:underline-offset-4 prose-blockquote:border-l-[var(--color-accent-gold)] prose-img:rounded-2xl"
                    dangerouslySetInnerHTML={{ __html: post.body ?? '' }}
                />

                {post.tags.length > 0 && (
                    <footer className="mt-12 border-t border-[var(--hairline)] pt-7">
                        <p className="text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                            Tag
                        </p>
                        <ul className="mt-4 flex flex-wrap gap-2">
                            {post.tags.map((tag) => (
                                <li key={tag.id}>
                                    {tag.url ? (
                                        <Link
                                            href={tag.url}
                                            data-testid="post-tag-link"
                                            className="inline-block rounded-full border border-[var(--hairline)] bg-card px-4 py-1.5 text-sm text-muted-foreground transition-colors hover:border-[var(--brand-forest)]/40 hover:text-[var(--brand-forest)]"
                                        >
                                            {tag.name}
                                        </Link>
                                    ) : (
                                        <span className="inline-block rounded-full border border-[var(--hairline)] bg-card px-4 py-1.5 text-sm text-muted-foreground">
                                            {tag.name}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </footer>
                )}
            </article>
        </PublicLayout>
    );
}
