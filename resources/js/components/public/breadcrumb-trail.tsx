import { Head, Link, usePage } from '@inertiajs/react';
import { ChevronRight, Home } from 'lucide-react';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

export type BreadcrumbTrailProps = {
    menu?: PublicMenuItem[];
    title: string;
    /** Induk eksplisit (mis. jenis konten untuk detail berita). */
    parent?: { label: string; url: string };
    homeUrl?: string;
    className?: string;
};

type Crumb = { label: string; url?: string };

function internalPath(url?: string): string | null {
    if (!url || url.startsWith('http')) {
        return null;
    }

    return url.split('?')[0];
}

/** Cari jejak menu (induk → anak) yang cocok dengan path saat ini. */
function trailFromMenu(
    menu: PublicMenuItem[],
    currentPath: string,
): Crumb[] | null {
    for (const parent of menu) {
        if (internalPath(parent.url) === currentPath) {
            return [{ label: parent.label }];
        }

        for (const child of parent.children ?? []) {
            if (internalPath(child.url) === currentPath) {
                return [
                    { label: parent.label, url: parent.url },
                    { label: child.label },
                ];
            }
        }
    }

    return null;
}

/**
 * Remah roti (breadcrumb) otomatis dari struktur menu utama.
 */
export function BreadcrumbTrail({
    menu = [],
    title,
    parent,
    homeUrl = '/',
    className,
}: BreadcrumbTrailProps) {
    const { url } = usePage();
    const currentPath = url.split('?')[0];

    if (currentPath === homeUrl) {
        return null;
    }

    // `parent` eksplisit (mis. detail berita) selalu diprioritaskan agar
    // induknya konsisten tampil, baru fallback ke pencocokan struktur menu
    // (untuk halaman statis) — sebelumnya urutan ini terbalik.
    const trail = parent
        ? [parent, { label: title }]
        : (trailFromMenu(menu, currentPath) ?? [{ label: title }]);

    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [{ label: 'Beranda', url: homeUrl }, ...trail].map(
            (crumb, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: crumb.label,
                ...(crumb.url
                    ? {
                          item:
                              typeof window === 'undefined'
                                  ? crumb.url
                                  : new URL(crumb.url, window.location.origin)
                                        .href,
                      }
                    : {}),
            }),
        ),
    };

    return (
        <>
            <Head>
                <script
                    type="application/ld+json"

                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(jsonLd),
                    }}
                />
            </Head>
            <nav
                aria-label="Remah roti"
                data-testid="breadcrumb"
                className={cn(
                    'mb-6 flex items-center gap-1.5 text-xs',
                    className,
                )}
            >
                <Link
                    href={homeUrl}
                    data-testid="breadcrumb-home"
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-muted-foreground transition-colors hover:text-[var(--brand-forest)]"
                >
                    <Home className="size-3.5" aria-hidden />
                    Beranda
                </Link>
                {trail.map((crumb, index) => {
                    const last = index === trail.length - 1;

                    return (
                        <span
                            key={`${crumb.label}-${index}`}
                            className="flex items-center gap-1.5"
                        >
                            <ChevronRight
                                className="size-3.5 shrink-0 text-muted-foreground/50"
                                aria-hidden
                            />
                            {last || !crumb.url ? (
                                <span
                                    aria-current={last ? 'page' : undefined}
                                    data-testid={
                                        last ? 'breadcrumb-current' : undefined
                                    }
                                    className={cn(
                                        'px-1 font-semibold',
                                        last
                                            ? 'text-[var(--brand-forest)]'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {crumb.label}
                                </span>
                            ) : (
                                <a
                                    href={crumb.url}
                                    className="rounded-full px-1 text-muted-foreground transition-colors hover:text-[var(--brand-forest)]"
                                >
                                    {crumb.label}
                                </a>
                            )}
                        </span>
                    );
                })}
            </nav>
        </>
    );
}
