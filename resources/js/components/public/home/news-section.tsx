import {
    ArrowUpRight,
    Calendar,
    FileText,
    Megaphone,
    Newspaper,
} from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useRef, useState } from 'react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Reveal } from '@/components/public/reveal';
import { cn } from '@/lib/utils';

export type FeaturedImage = {
    src: string;
    srcset?: string;
    alt?: string;
};

export type PostItem = {
    id: number | string;
    title: string;
    url: string;
    excerpt?: string | null;
    published_at?: string | null;
    featured?: FeaturedImage | boolean | null;
    category?: { id: number; name: string; url?: string } | null;
};

export interface NewsSectionProps {
    latestPosts?: PostItem[];
    announcements?: PostItem[];
    panggilanSidang?: PostItem[];
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    className?: string;
}

function formatDate(dateString?: string | null): string | null {
    if (!dateString) {
        return null;
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(date);
}

function linkProps(url: string) {
    const isExternal = url.startsWith('http');

    return {
        target: isExternal ? '_blank' : undefined,
        rel: isExternal ? 'noopener noreferrer' : undefined,
    };
}

function FeaturedPost({ post }: { post: PostItem }) {
    const date = formatDate(post.published_at);
    const featuredSrc =
        typeof post.featured === 'object' && post.featured !== null
            ? post.featured.src
            : null;
    const featuredAlt =
        typeof post.featured === 'object' && post.featured !== null
            ? post.featured.alt
            : post.title;

    return (
        <a
            href={post.url}
            {...linkProps(post.url)}
            data-testid="news-featured"
            className="group relative flex h-full min-h-[380px] flex-col justify-end overflow-hidden rounded-[1.5rem] bg-[var(--brand-forest-deep)] p-7 text-white md:p-10"
        >
            {featuredSrc ? (
                <>
                    <div className="absolute inset-0 overflow-hidden">
                        <img
                            src={featuredSrc}
                            alt={featuredAlt || post.title}
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[var(--brand-forest-deep)] via-[var(--brand-forest-deep)]/75 to-black/30" />
                </>
            ) : (
                <>
                    <span
                        aria-hidden
                        className="motif-geometric pointer-events-none absolute inset-0 opacity-[0.07] transition-transform duration-700 group-hover:scale-110"
                    />
                    <span
                        aria-hidden
                        className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-[var(--color-accent-gold)]/20 blur-3xl"
                    />
                </>
            )}
            <div className="relative z-10">
                <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-accent-gold)]/40 bg-white/10 px-3 py-1 text-xs font-bold tracking-[0.15em] text-[var(--color-accent-gold)] uppercase backdrop-blur-xs">
                    Sorotan
                </span>
                <h3 className="mt-6 font-display text-2xl leading-[1.15] font-semibold text-balance text-white drop-shadow-xs md:text-4xl">
                    {post.title}
                </h3>
                {post.excerpt && (
                    <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-white/80 md:text-base">
                        {post.excerpt}
                    </p>
                )}
                <div className="mt-7 flex items-center gap-4 text-sm">
                    {date && (
                        <span className="inline-flex items-center gap-1.5 text-white/70">
                            <Calendar className="size-3.5" aria-hidden />
                            {date}
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-accent-gold)]">
                        Baca selengkapnya
                        <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                </div>
            </div>
        </a>
    );
}

function PostRow({ post, index }: { post: PostItem; index: number }) {
    const date = formatDate(post.published_at);
    const featuredSrc =
        typeof post.featured === 'object' && post.featured !== null
            ? post.featured.src
            : null;

    return (
        <a
            href={post.url}
            {...linkProps(post.url)}
            data-testid={`news-row-${index}`}
            className="group flex items-center gap-4 border-b border-[var(--hairline)] py-4 transition-colors last:border-0 hover:border-[var(--brand-forest)]/30"
        >
            {featuredSrc ? (
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-[var(--hairline)] bg-muted md:size-20">
                    <img
                        src={featuredSrc}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                    />
                </div>
            ) : (
                <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-forest)]/10 font-display text-lg font-bold text-[var(--brand-forest)] tabular-nums md:size-16">
                    {String(index + 1).padStart(2, '0')}
                </div>
            )}
            <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block font-display text-base leading-snug font-semibold text-foreground transition-colors group-hover:text-[var(--brand-forest)] md:text-lg">
                    {post.title}
                </span>
                {date && (
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs tracking-wide text-muted-foreground">
                        <Calendar className="size-3" aria-hidden />
                        {date}
                    </span>
                )}
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--brand-forest)]" />
        </a>
    );
}

const TABS = [
    { key: 'berita', label: 'Berita', icon: Newspaper },
    { key: 'pengumuman', label: 'Pengumuman', icon: Megaphone },
    { key: 'panggilan-sidang', label: 'Panggilan Sidang', icon: FileText },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/**
 * Berita gaya editorial: satu sorotan besar + daftar bernomor, dengan tab pil.
 */
export function NewsSection({
    latestPosts = [],
    announcements = [],
    panggilanSidang = [],
    eyebrow = 'Ruang Informasi',
    title = 'Kabar & informasi resmi',
    subtitle = 'Berita, pengumuman, dan panggilan sidang Pengadilan Agama Penajam.',
    className,
}: NewsSectionProps) {
    const [active, setActive] = useState<TabKey>('berita');
    const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
        berita: null,
        pengumuman: null,
        'panggilan-sidang': null,
    });

    function selectTab(tab: TabKey) {
        setActive(tab);
        tabRefs.current[tab]?.focus();
    }

    function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const currentIndex = TABS.findIndex((tab) => tab.key === active);
        let nextIndex = currentIndex;

        if (event.key === 'ArrowRight') {
            nextIndex = (currentIndex + 1) % TABS.length;
        } else if (event.key === 'ArrowLeft') {
            nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
        } else if (event.key === 'Home') {
            nextIndex = 0;
        } else if (event.key === 'End') {
            nextIndex = TABS.length - 1;
        } else {
            return;
        }

        event.preventDefault();
        selectTab(TABS[nextIndex].key);
    }

    const collections: Record<TabKey, PostItem[]> = {
        berita: latestPosts,
        pengumuman: announcements,
        'panggilan-sidang': panggilanSidang,
    };

    const items = collections[active];
    const [featured, ...rest] = items;

    return (
        <div className={cn('relative', className)} data-testid="news-section">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <SectionHeading
                    id="news-heading"
                    title={title}
                    subtitle={subtitle}
                    eyebrow={eyebrow}
                    className="mb-0"
                />
                <div
                    role="tablist"
                    aria-label="Kategori informasi"
                    className="flex w-full max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-card/70 p-1.5 lg:w-auto lg:rounded-full"
                >
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = active === tab.key;

                        return (
                            <button
                                key={tab.key}
                                ref={(element) => {
                                    tabRefs.current[tab.key] = element;
                                }}
                                id={`news-tab-${tab.key}`}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                aria-controls="news-tabpanel"
                                tabIndex={isActive ? 0 : -1}
                                data-testid={`news-tab-${tab.key}`}
                                onClick={() => setActive(tab.key)}
                                onKeyDown={handleTabKeyDown}
                                className={cn(
                                    'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all duration-300',
                                    isActive
                                        ? 'bg-[var(--brand-forest)] text-white shadow-sm'
                                        : 'text-muted-foreground hover:bg-[var(--brand-forest)]/8 hover:text-foreground',
                                )}
                            >
                                <Icon className="size-4" aria-hidden />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                id="news-tabpanel"
                role="tabpanel"
                aria-labelledby={`news-tab-${active}`}
            >
                {items.length === 0 ? (
                    <p className="mt-12 rounded-2xl border border-dashed border-[var(--hairline)] py-16 text-center text-sm text-muted-foreground">
                        Belum ada konten pada kategori ini.
                    </p>
                ) : (
                    <div className="mt-8 grid gap-8 sm:mt-10 md:grid-cols-[1.05fr_0.95fr] md:gap-8 lg:mt-12 lg:gap-14">
                        {featured && (
                            <Reveal direction="left">
                                <FeaturedPost post={featured} />
                            </Reveal>
                        )}
                        <Reveal delay={0.12} direction="right">
                            <div className="flex flex-col">
                                {rest.slice(0, 5).map((post, index) => (
                                    <PostRow
                                        key={post.id}
                                        post={post}
                                        index={index}
                                    />
                                ))}
                                {rest.length === 0 && (
                                    <p className="text-sm text-muted-foreground">
                                        Belum ada konten lain pada kategori ini.
                                    </p>
                                )}
                            </div>
                        </Reveal>
                    </div>
                )}
            </div>
        </div>
    );
}

export default NewsSection;
