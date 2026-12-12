import { Link } from '@inertiajs/react';
import { ArrowUpRight, Calendar, FileSearch } from 'lucide-react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { EmptyState } from '@/components/public/empty-state';
import { PageHeader } from '@/components/public/page-header';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

type PostItem = {
    id: number;
    title: string;
    url: string;
    excerpt: string;
    featured: { src: string; srcset: string; alt: string } | null;
    published_at: string | null;
    category: { id: number; name: string; url: string } | null;
};

type Props = PublicLayoutSharedProps & {
    taxonomy: { eyebrow: string; name: string };
    posts: {
        data: PostItem[];
        links: { url: string | null; label: string; active: boolean }[];
        current_page: number;
        last_page: number;
    };
    seo: SeoProps;
};

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
        new Date(value),
    );
}

export default function TaxonomyArchive(props: Props) {
    const { taxonomy, posts, seo, ...layoutProps } = props;

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <section
                className="space-y-12 py-10 md:py-14"
                data-testid="taxonomy-archive"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={taxonomy.name}
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow={taxonomy.eyebrow}
                    title={taxonomy.name}
                    subtitle={`${posts.data.length > 0 ? `Halaman ${posts.current_page} dari ${posts.last_page}` : 'Belum ada konten'}`}
                    className="max-w-3xl"
                />

                {posts.data.length === 0 ? (
                    <EmptyState
                        icon={FileSearch}
                        title="Belum ada konten"
                        description={`Konten dengan ${taxonomy.eyebrow.toLowerCase()} ini akan tampil di sini.`}
                    />
                ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {posts.data.map((post, index) => (
                            <Reveal
                                key={post.id}
                                delay={Math.min(0.05 * index, 0.3)}
                                className="h-full"
                            >
                                <article className="group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-card transition-all duration-500 hover:-translate-y-1 hover:border-[var(--brand-forest)]/30">
                                    {post.featured ? (
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                                            <img
                                                src={post.featured.src}
                                                srcSet={
                                                    post.featured.srcset ||
                                                    undefined
                                                }
                                                alt={
                                                    post.featured.alt ||
                                                    post.title
                                                }
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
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
                                                {taxonomy.name}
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
                                        {formatDate(post.published_at) && (
                                            <time
                                                dateTime={
                                                    post.published_at ?? ''
                                                }
                                                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                                            >
                                                <Calendar className="size-3.5" />
                                                {formatDate(post.published_at)}
                                            </time>
                                        )}
                                        <h2 className="mt-3 font-display text-xl leading-snug font-semibold transition-colors group-hover:text-[var(--brand-forest)]">
                                            <Link href={post.url}>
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
                                            <ArrowUpRight className="size-4" />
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
                                    {link.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')
                                        .replace('Previous', 'Sebelumnya')
                                        .replace('Next', 'Berikutnya')}
                                </Link>
                            ) : null,
                        )}
                    </nav>
                )}
            </section>
        </PublicLayout>
    );
}
