import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, SearchX } from 'lucide-react';
import { useState } from 'react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { PageHeader } from '@/components/public/page-header';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PublicLayout from '@/layouts/public-layout';
import type { PublicLayoutSharedProps } from '@/layouts/public-layout';

type FeaturedImage = {
    src: string;
    srcset?: string;
    alt?: string;
};

type SearchResult = {
    id: string;
    title: string;
    excerpt: string | null;
    url: string;
    type: string;
    published_at: string | null;
    featured?: FeaturedImage | null;
};

type SearchPageProps = PublicLayoutSharedProps & {
    query: string;
    results: SearchResult[];
    seo: SeoProps;
};

export default function SearchPage(props: SearchPageProps) {
    const { query, results, seo, ...layoutProps } = props;
    const [term, setTerm] = useState(query);

    function submit(event: React.FormEvent) {
        event.preventDefault();
        router.get('/pencarian', { q: term }, { preserveState: true });
    }

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <section
                className="space-y-10 py-10 md:py-14"
                data-testid="search-page"
            >
                <BreadcrumbTrail
                    menu={layoutProps.headerMenu}
                    title="Pencarian"
                    homeUrl={layoutProps.homeUrl}
                />
                <PageHeader
                    eyebrow="Pencarian"
                    title={query ? `Hasil untuk “${query}”` : 'Cari informasi'}
                    subtitle={
                        query
                            ? `${results.length} hasil ditemukan pada berita, pengumuman, dan halaman layanan.`
                            : 'Ketik kata kunci untuk menelusuri berita, pengumuman, dan halaman layanan.'
                    }
                    className="max-w-3xl"
                >
                    <form
                        onSubmit={submit}
                        className="mt-6 flex flex-wrap gap-2"
                        role="search"
                    >
                        <Input
                            value={term}
                            onChange={(event) => setTerm(event.target.value)}
                            placeholder="Cari perkara, layanan, pengumuman…"
                            aria-label="Kata kunci pencarian"
                            data-testid="search-page-input"
                            className="h-12 max-w-md flex-1 rounded-full border-[var(--hairline)] bg-card px-5"
                        />
                        <Button
                            type="submit"
                            data-testid="search-page-submit"
                            className="h-12 rounded-full bg-[var(--brand-forest)] px-6 font-semibold text-white hover:bg-[var(--brand-forest-deep)]"
                        >
                            Cari
                        </Button>
                    </form>
                </PageHeader>

                {query && results.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--hairline)] px-6 py-16 text-center">
                        <SearchX
                            className="mx-auto size-8 text-muted-foreground"
                            aria-hidden
                        />
                        <h2 className="mt-4 font-display text-xl font-semibold">
                            Tidak ada hasil
                        </h2>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Coba kata kunci lain, misalnya “cerai”, “biaya
                            perkara”, atau “jadwal sidang”.
                        </p>
                    </div>
                ) : (
                    <ul className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
                        {results.map((result, index) => (
                            <li key={result.id}>
                                <Reveal delay={Math.min(0.04 * index, 0.3)}>
                                    <Link
                                        href={result.url}
                                        data-testid={`search-result-${index}`}
                                        className="group flex items-start gap-4 py-6 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:gap-6"
                                    >
                                        {result.featured?.src && (
                                            <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-[var(--hairline)] bg-muted md:size-24">
                                                <img
                                                    src={result.featured.src}
                                                    alt={
                                                        result.featured.alt ||
                                                        result.title
                                                    }
                                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                                    loading="lazy"
                                                />
                                            </div>
                                        )}
                                        <span className="min-w-0 flex-1">
                                            <span className="text-xs font-bold tracking-[0.18em] text-[color-mix(in_oklab,var(--accent-gold)_70%,var(--foreground))] uppercase">
                                                {result.type}
                                            </span>
                                            <span className="mt-1.5 block font-display text-xl leading-snug font-semibold transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[var(--brand-forest)]">
                                                {result.title}
                                            </span>
                                            {result.excerpt && (
                                                <span className="mt-1.5 line-clamp-2 block text-sm text-muted-foreground">
                                                    {result.excerpt}
                                                </span>
                                            )}
                                        </span>
                                        <ArrowUpRight className="mt-6 size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--brand-forest)]" />
                                    </Link>
                                </Reveal>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </PublicLayout>
    );
}
