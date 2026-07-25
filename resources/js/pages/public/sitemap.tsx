import { Link } from '@inertiajs/react';
import { ArrowUpRight, ExternalLink } from 'lucide-react';
import { BreadcrumbTrail } from '@/components/public/breadcrumb-trail';
import { Reveal } from '@/components/public/reveal';
import type { SeoProps } from '@/components/seo/meta-head';
import PublicLayout from '@/layouts/public-layout';
import type {
    PublicLayoutSharedProps,
    PublicMenuItem,
} from '@/layouts/public-layout';

type LinkItem = { label: string; url: string };

type SitemapProps = PublicLayoutSharedProps & {
    pages: LinkItem[];
    archives: LinkItem[];
    services: LinkItem[];
    seo: SeoProps;
};

function isExternal(url: string): boolean {
    return url.startsWith('http');
}

function LinkList({ items }: { items: LinkItem[] }) {
    return (
        <ul className="mt-4 space-y-1">
            {items.map((item) => (
                <li key={`${item.label}-${item.url}`}>
                    {isExternal(item.url) ? (
                        <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-[var(--brand-forest)]"
                        >
                            {item.label}
                            <ExternalLink
                                className="size-3.5 opacity-50"
                                aria-hidden
                            />
                        </a>
                    ) : (
                        <Link
                            href={item.url}
                            className="group inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-[var(--brand-forest)]"
                        >
                            <span
                                aria-hidden
                                className="h-px w-0 bg-[var(--color-accent-gold)] transition-all duration-300 group-hover:w-3"
                            />
                            {item.label}
                            <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
                        </Link>
                    )}
                </li>
            ))}
        </ul>
    );
}

function SectionCard({
    title,
    children,
    delay,
}: {
    title: string;
    children: React.ReactNode;
    delay: number;
}) {
    return (
        <Reveal delay={delay} className="h-full">
            <section className="h-full rounded-[1.25rem] border border-[var(--hairline)] bg-card p-7">
                <h2 className="flex items-center gap-3 text-[0.68rem] font-bold tracking-[0.2em] text-[color-mix(in_oklab,var(--accent-gold)_72%,var(--foreground))] uppercase">
                    <span
                        aria-hidden
                        className="rule-gold h-px w-6 rounded-full"
                    />
                    {title}
                </h2>
                {children}
            </section>
        </Reveal>
    );
}

export default function SitemapPage(props: SitemapProps) {
    const { pages, archives, services, seo, ...layoutProps } = props;
    const menu: PublicMenuItem[] = layoutProps.headerMenu ?? [];

    return (
        <PublicLayout {...layoutProps} {...seo}>
            <div className="space-y-10 py-10 md:py-14" data-testid="sitemap-page">
                <BreadcrumbTrail
                    menu={menu}
                    title="Peta Situs"
                    homeUrl={layoutProps.homeUrl}
                />
                <header className="max-w-3xl">
                    <h1 className="font-display text-4xl leading-[1.05] font-semibold tracking-[-0.02em] text-balance sm:text-5xl">
                        Peta Situs
                    </h1>
                    <p className="mt-3 text-sm text-muted-foreground">
                        Semua halaman, layanan, dan kanal informasi Pengadilan
                        Agama Penajam dalam satu daftar.
                    </p>
                </header>

                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {menu.map((item, index) => (
                        <SectionCard
                            key={item.label}
                            title={item.label}
                            delay={Math.min(index * 0.05, 0.3)}
                        >
                            <LinkList
                                items={
                                    (item.children ?? []).length > 0
                                        ? (item.children ?? []).map((child) => ({
                                              label: child.label,
                                              url: child.url ?? '#',
                                          }))
                                        : [
                                              {
                                                  label: item.label,
                                                  url: item.url ?? '#',
                                              },
                                          ]
                                }
                            />
                        </SectionCard>
                    ))}

                    <SectionCard title="Kanal Berita" delay={0.1}>
                        <LinkList items={archives} />
                    </SectionCard>

                    <SectionCard title="Akses Cepat" delay={0.15}>
                        <LinkList items={services} />
                    </SectionCard>

                    <SectionCard title="Semua Halaman" delay={0.2}>
                        <LinkList items={pages} />
                    </SectionCard>
                </div>
            </div>
        </PublicLayout>
    );
}
