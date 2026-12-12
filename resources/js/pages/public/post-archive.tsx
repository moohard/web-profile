import { Link } from '@inertiajs/react';
import { ArrowUpRight, Calendar } from 'lucide-react';
import { useState } from 'react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { PageHeader } from '@/components/public/page-header';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

type ContentTypeProp = {
    slug: string;
    name: string;
};

type FeaturedImage = {
    src: string;
    srcset: string;
    alt: string;
};

type PostItem = {
    id: number;
    title: string;
    url: string;
    excerpt: string;
    featured: FeaturedImage | null;
    published_at: string | null;
    category: { id: number; name: string; url?: string } | null;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type PaginatedPosts = {
    data: PostItem[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
};

type PostArchiveProps = PublicLayoutSharedProps & {
    contentType: ContentTypeProp;
    posts: PaginatedPosts;
    seo: SeoProps;
};

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
    }).format(new Date(value));
}

function paginationLabel(label: string): string {
    return label
        .replace('&laquo;', '‹')
        .replace('&raquo;', '›')
        .replace('Previous', 'Sebelumnya')
        .replace('Next', 'Berikutnya');
}

export default function PostArchive(props: PostArchiveProps) {
    const { contentType, posts, seo, ...layoutProps } = props;
    const [loading, setLoading] = useState(false);

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <section
                className="space-y-12 py-10 md:py-14"
                aria-busy={loading}
                aria-live="polite"
                data-testid="post-archive"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={contentType.name}
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow="Arsip konten"
                    title={contentType.name}
                    subtitle={`Halaman ${posts.current_page} dari ${posts.last_page}`}
                    className="max-w-3xl"
                />

                {loading && (
                    <p className="rounded-2xl border border-[var(--hairline)] bg-card px-4 py-3 text-sm text-muted-foreground">
                        Memuat konten…
                    </p>
                )}

                {posts.data.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--hairline)] px-6 py-16 text-center">
                        <h2 className="font-display text-xl font-semibold">
                            Belum ada konten
                        </h2>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Konten yang sudah dipublikasikan akan tampil di
                            sini.
                        </p>
                    </div>
                ) : (
                    <div
                        className={cn(
                            'grid gap-5 transition-opacity motion-reduce:transition-none sm:grid-cols-2 lg:grid-cols-3',
                            loading ? 'opacity-50' : 'opacity-100',
                        )}
                    >
                        {posts.data.map((post, index) => (
                            <Reveal
                                key={post.id}
                                delay={Math.min(0.05 * index, 0.3)}
                                className="h-full"
                            >
                                <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-card transition-all duration-500 hover:-translate-y-1 hover:border-[var(--brand-forest)]/30 hover:shadow-[0_26px_54px_-34px_rgba(16,40,24,0.4)]">
                                    {post.featured ? (
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                                            <img
                                                src={post.featured.src}
                                                srcSet={
                                                    post.featured.srcset ||
                                                    undefined
                                                }
                                                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                                                alt={
                                                    post.featured.alt ||
                                                    post.title
                                                }
                                                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                                loading="lazy"
                                            />
                                        </div>
                                    ) : (
                                        <div
                                            className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[var(--brand-forest-deep)] to-[#11301e] p-5 text-white"
                                            aria-hidden="true"
                                        >
                                            <span className="motif-geometric absolute inset-0 opacity-10" />
                                            <span className="pointer-events-none absolute -top-12 -right-12 size-36 rounded-full bg-[var(--color-accent-gold)]/20 blur-2xl" />
                                            <span className="relative z-10 inline-flex self-start rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold tracking-wider uppercase backdrop-blur-xs">
                                                {contentType.name}
                                            </span>
                                            <div className="relative z-10 flex items-center justify-between text-xs text-white/70">
                                                <span>PA Penajam</span>
                                                <span className="text-[var(--color-accent-gold)]">
                                                    ★ Resmi
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex flex-1 flex-col p-6">
                                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                            {post.category &&
                                                (post.category.url ? (
                                                    <Link
                                                        href={post.category.url}
                                                        data-testid="post-category-link"
                                                        className="rounded-full bg-[var(--brand-forest)]/10 px-3 py-1 font-semibold text-[var(--brand-forest)] transition-colors hover:bg-[var(--brand-forest)]/20"
                                                    >
                                                        {post.category.name}
                                                    </Link>
                                                ) : (
                                                    <span className="rounded-full bg-[var(--brand-forest)]/10 px-3 py-1 font-semibold text-[var(--brand-forest)]">
                                                        {post.category.name}
                                                    </span>
                                                ))}
                                            {formatDate(post.published_at) && (
                                                <time
                                                    dateTime={
                                                        post.published_at ?? ''
                                                    }
                                                    className="inline-flex items-center gap-1.5"
                                                >
                                                    <Calendar className="size-3.5" />
                                                    {formatDate(
                                                        post.published_at,
                                                    )}
                                                </time>
                                            )}
                                        </div>
                                        <h2 className="mt-4 font-display text-xl leading-snug font-semibold transition-colors group-hover:text-[var(--brand-forest)]">
                                            <Link
                                                href={post.url}
                                                className="outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                {post.title}
                                            </Link>
                                        </h2>
                                        {post.excerpt && (
                                            <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                                                {post.excerpt}
                                            </p>
                                        )}
                                        <Link
                                            href={post.url}
                                            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-forest)]"
                                        >
                                            Baca selengkapnya
                                            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </Link>
                                    </div>
                                </article>
                            </Reveal>
                        ))}
                    </div>
                )}

                {posts.last_page > 1 && (
                    <nav
                        aria-label="Pagination konten"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {posts.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    preserveScroll
                                    onStart={() => setLoading(true)}
                                    onFinish={() => setLoading(false)}
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                    className={cn(
                                        'inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors',
                                        link.active
                                            ? 'border-transparent bg-[var(--brand-forest)] text-white'
                                            : 'border-[var(--hairline)] bg-card hover:border-[var(--brand-forest)]/30',
                                    )}
                                >
                                    {paginationLabel(link.label)}
                                </Link>
                            ) : (
                                <span
                                    key={`${link.label}-${index}`}
                                    className="inline-flex min-h-10 cursor-not-allowed items-center rounded-full border border-[var(--hairline)] px-4 text-sm text-muted-foreground opacity-50"
                                >
                                    {paginationLabel(link.label)}
                                </span>
                            ),
                        )}
                    </nav>
                )}
            </section>
        </PublicLayout>
    );
}
