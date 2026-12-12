import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    ChevronRight,
    ExternalLink,
    FolderOpen,
    Newspaper,
    Scale,
} from 'lucide-react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { ContentReader } from '@/components/public/content-reader';
import { PageActions } from '@/components/public/page-actions';
import { PageHeader } from '@/components/public/page-header';
import { TableOfContents } from '@/components/public/table-of-contents';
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

type RecentPostItem = {
    id: number;
    title: string;
    slug: string;
    url: string;
    published_at: string | null;
    featured: FeaturedImage | null;
};

type CategoryItem = {
    id: number;
    name: string;
    slug: string;
    url: string;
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
    recentPosts?: RecentPostItem[];
    categories?: CategoryItem[];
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

function formatShortDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value));
}

export default function PostShow(props: PostShowProps) {
    const {
        post,
        contentType,
        recentPosts = [],
        categories = [],
        seo,
        jsonLd,
        ...layoutProps
    } = props;

    return (
        <PublicLayout {...layoutProps} {...seo} jsonLd={jsonLd}>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title={post.title}
                    parent={{
                        label: contentType.name,
                        url: `/${contentType.slug}`,
                    }}
                    homeUrl={layoutProps.homeUrl}
                />

                <div className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_24rem]">
                    {/* Kolom Konten Utama */}
                    <article className="min-w-0" data-testid="post-show">
                        <PageHeader
                            eyebrow={
                                <>
                                    {contentType.name}
                                    {post.category &&
                                        (post.category.url ? (
                                            <Link
                                                href={post.category.url}
                                                data-testid="post-category-link"
                                                className="text-muted-foreground normal-case transition-colors hover:text-[var(--brand-forest)]"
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
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-5">
                                {formatDate(post.published_at) && (
                                    <time
                                        dateTime={post.published_at ?? ''}
                                        className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm"
                                    >
                                        <Calendar
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                        Dipublikasikan{' '}
                                        {formatDate(post.published_at)}
                                    </time>
                                )}
                                <PageActions title={post.title} />
                            </div>
                        </PageHeader>

                        {/* Hero Thumbnail Canvas */}
                        {post.featured ? (
                            <figure className="relative my-7 overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-muted shadow-sm">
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
                            <figure className="relative my-7 overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-gradient-to-br from-[var(--brand-forest-deep)] via-[var(--brand-forest)] to-[#11301e] p-7 text-white shadow-sm md:p-10">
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
                                            Pengadilan Agama Penajam ·
                                            Integritas &amp; Pelayanan Prima
                                        </p>
                                    </div>
                                </div>
                            </figure>
                        )}

                        <ContentReader
                            title={post.title}
                            html={post.body ?? ''}
                            locale={layoutProps.locale}
                            naturalAvailable={layoutProps.naturalTtsEnabled}
                            strings={layoutProps.ui?.tts}
                            className="my-6"
                        />

                        {/* Konten Artikel dengan id="post-content" untuk auto TableOfContents */}
                        <div
                            id="post-content"
                            className="prose mt-8 max-w-none prose-neutral dark:prose-invert prose-headings:scroll-mt-28 prose-headings:font-display prose-headings:font-semibold prose-headings:tracking-tight prose-a:text-[var(--brand-forest)] prose-a:underline-offset-4 prose-blockquote:rounded-r-xl prose-blockquote:border-l prose-blockquote:border-l-[var(--color-accent-gold)] prose-blockquote:bg-[var(--paper)]/50 prose-blockquote:px-5 prose-blockquote:py-2.5 prose-blockquote:italic prose-img:rounded-2xl prose-img:border prose-img:border-[var(--hairline)]"
                            dangerouslySetInnerHTML={{
                                __html: post.body ?? '',
                            }}
                        />

                        {post.tags.length > 0 && (
                            <footer className="mt-12 border-t border-[var(--hairline)] pt-7">
                                <p className="text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                                    Tag Terkait
                                </p>
                                <ul className="mt-3.5 flex flex-wrap gap-2">
                                    {post.tags.map((tag) => (
                                        <li key={tag.id}>
                                            {tag.url ? (
                                                <Link
                                                    href={tag.url}
                                                    data-testid="post-tag-link"
                                                    className="inline-block rounded-full border border-[var(--hairline)] bg-card px-4 py-1.5 text-xs text-muted-foreground transition-all duration-200 hover:border-[var(--brand-forest)]/40 hover:text-[var(--brand-forest)] hover:shadow-xs"
                                                >
                                                    #{tag.name}
                                                </Link>
                                            ) : (
                                                <span className="inline-block rounded-full border border-[var(--hairline)] bg-card px-4 py-1.5 text-xs text-muted-foreground">
                                                    #{tag.name}
                                                </span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </footer>
                        )}

                        {/* Navigasi Kembali */}
                        <div className="mt-8 border-t border-[var(--hairline)] pt-6">
                            <Link
                                href={`/${contentType.slug}`}
                                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-forest)] transition-colors hover:text-[var(--brand-forest-deep)]"
                            >
                                <ArrowLeft className="size-4" aria-hidden />
                                Kembali ke {contentType.name}
                            </Link>
                        </div>
                    </article>

                    {/* Sidebar Kolom Kanan */}
                    <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start print:hidden">
                        {/* 1. Daftar Isi Otomatis (Muncul jika ada h2/h3) */}
                        <TableOfContents containerId="post-content" />

                        {/* 2. Berita & Pengumuman Terbaru */}
                        {recentPosts.length > 0 && (
                            <section
                                aria-label="Konten Terbaru"
                                className="rounded-[1.25rem] border border-[var(--hairline)] bg-card p-6 shadow-xs"
                            >
                                <h2 className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-[color-mix(in_oklab,var(--accent-gold)_72%,var(--foreground))] uppercase">
                                    <Newspaper className="size-4" aria-hidden />
                                    {contentType.name} Terkini
                                </h2>
                                <div className="mt-5 divide-y divide-[var(--hairline)]">
                                    {recentPosts.map((item) => (
                                        <article
                                            key={item.id}
                                            className="group py-3.5 first:pt-0 last:pb-0"
                                        >
                                            <Link
                                                href={item.url}
                                                className="flex gap-3 text-start"
                                            >
                                                {item.featured && (
                                                    <img
                                                        src={item.featured.src}
                                                        alt={item.title}
                                                        className="size-16 shrink-0 rounded-lg border border-[var(--hairline)] object-cover transition-transform group-hover:scale-105"
                                                        loading="lazy"
                                                    />
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="line-clamp-2 text-xs font-semibold text-foreground transition-colors group-hover:text-[var(--brand-forest)]">
                                                        {item.title}
                                                    </h3>
                                                    {item.published_at && (
                                                        <time
                                                            dateTime={
                                                                item.published_at
                                                            }
                                                            className="mt-1.5 block text-xs text-muted-foreground"
                                                        >
                                                            {formatShortDate(
                                                                item.published_at,
                                                            )}
                                                        </time>
                                                    )}
                                                </div>
                                            </Link>
                                        </article>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* 3. Akses Cepat Layanan Prioritas */}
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
                                    <span>Pendaftaran Online (E-Court)</span>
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

                        {/* 4. Kategori Konten */}
                        {categories.length > 0 && (
                            <section
                                aria-label="Kategori"
                                className="rounded-[1.25rem] border border-[var(--hairline)] bg-card p-6 shadow-xs"
                            >
                                <h2 className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-[color-mix(in_oklab,var(--accent-gold)_72%,var(--foreground))] uppercase">
                                    <FolderOpen
                                        className="size-4"
                                        aria-hidden
                                    />
                                    Kategori
                                </h2>
                                <ul className="mt-4 space-y-1.5">
                                    {categories.map((cat) => (
                                        <li key={cat.id}>
                                            <Link
                                                href={cat.url}
                                                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                            >
                                                <span>{cat.name}</span>
                                                <ChevronRight
                                                    className="size-3.5"
                                                    aria-hidden
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </aside>
                </div>
            </div>
        </PublicLayout>
    );
}
