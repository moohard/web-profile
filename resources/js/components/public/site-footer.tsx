import {
    ExternalLink,
    Facebook,
    Globe,
    Instagram,
    Mail,
    MapPin,
    Phone,
    Twitter,
    Youtube,
} from 'lucide-react';
import { RatingSummary } from '@/components/public/rating-summary';
import { WidgetRenderer } from '@/components/public/widget-renderer';
import type { WidgetItem } from '@/components/public/widget-renderer';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

export type RelatedLink = {
    label: string;
    url: string;
};

export type SiteFooterProps = {
    footer: {
        text: string | null;
        address: string | null;
        phone: string;
        email: string | null;
        social_links: Record<string, string>;
    };
    footerMenu?: PublicMenuItem[];
    relatedLinks?: RelatedLink[];
    rating: {
        totalRespondents: number;
        criteria: {
            id: number;
            name: string;
            average: number;
            total: number;
        }[];
    };
    widgets?: WidgetItem[];
    siteName?: string;
    currentPath: string;
    className?: string;
};

function socialIcon(key: string) {
    const name = key.toLowerCase();

    if (name === 'facebook') {
        return <Facebook className="size-4" />;
    }

    if (name === 'instagram') {
        return <Instagram className="size-4" />;
    }

    if (name === 'youtube') {
        return <Youtube className="size-4" />;
    }

    if (name === 'twitter' || name === 'x') {
        return <Twitter className="size-4" />;
    }

    return <Globe className="size-4" />;
}

function ColumnTitle({ children }: { children: string }) {
    return (
        <h2 className="flex items-center gap-3 text-[0.68rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
            <span aria-hidden className="rule-gold h-px w-6 rounded-full" />
            {children}
        </h2>
    );
}

/**
 * Footer portal: latar hijau paling gelap + motif, kolom kontak/menu/tautan/sosial.
 */
export function SiteFooter({
    footer,
    footerMenu = [],
    relatedLinks = [],
    rating,
    widgets = [],
    siteName = 'Pengadilan Agama Penajam',
    currentPath,
    className,
}: SiteFooterProps) {
    return (
        <footer
            id="kontak"
            data-testid="site-footer"
            className={cn(
                'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] text-white',
                className,
            )}
        >
            <div
                aria-hidden
                className="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.05]"
            />
            <div aria-hidden className="rule-gold absolute inset-x-0 top-0 h-px" />
            <div
                aria-hidden
                className="pointer-events-none absolute -top-28 left-1/4 -z-10 size-80 rounded-full bg-[var(--color-accent-gold)]/10 blur-[100px]"
            />

            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-20 lg:px-10">
                <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.2fr_0.8fr_0.9fr_1.1fr]">
                    <div>
                        <h2 className="font-display text-xl leading-tight font-semibold">
                            {siteName}
                        </h2>
                        {footer.text && (
                            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
                                {footer.text}
                            </p>
                        )}
                        <ul className="mt-6 space-y-3 text-sm text-white/70">
                            {footer.address && (
                                <li className="flex gap-3">
                                    <MapPin
                                        className="mt-0.5 size-4 shrink-0 text-[var(--color-accent-gold)]"
                                        aria-hidden
                                    />
                                    <span>{footer.address}</span>
                                </li>
                            )}
                            {footer.phone && (
                                <li>
                                    <a
                                        href={`tel:${footer.phone.replace(/\s/g, '')}`}
                                        className="inline-flex min-h-9 items-center gap-3 transition-colors hover:text-[var(--color-accent-gold)]"
                                    >
                                        <Phone
                                            className="size-4 shrink-0 text-[var(--color-accent-gold)]"
                                            aria-hidden
                                        />
                                        {footer.phone}
                                    </a>
                                </li>
                            )}
                            {footer.email && (
                                <li>
                                    <a
                                        href={`mailto:${footer.email}`}
                                        className="inline-flex min-h-9 items-center gap-3 transition-colors hover:text-[var(--color-accent-gold)]"
                                    >
                                        <Mail
                                            className="size-4 shrink-0 text-[var(--color-accent-gold)]"
                                            aria-hidden
                                        />
                                        {footer.email}
                                    </a>
                                </li>
                            )}
                        </ul>
                    </div>

                    <div>
                        <ColumnTitle>Menu</ColumnTitle>
                        <ul className="mt-5 space-y-1">
                            {footerMenu.map((item, i) => (
                                <li key={`${item.label}-${i}`}>
                                    <a
                                        href={item.url ?? '#'}
                                        aria-current={
                                            item.url === currentPath
                                                ? 'page'
                                                : undefined
                                        }
                                        className="group inline-flex min-h-9 items-center gap-2 text-sm text-white/70 transition-colors hover:text-[var(--color-accent-gold)]"
                                    >
                                        <span
                                            aria-hidden
                                            className="h-px w-0 bg-[var(--color-accent-gold)] transition-all duration-300 group-hover:w-3"
                                        />
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                            {footerMenu.length === 0 && (
                                <li className="text-sm text-white/40">
                                    Belum ada menu footer.
                                </li>
                            )}
                        </ul>
                    </div>

                    <div>
                        <ColumnTitle>Tautan Terkait</ColumnTitle>
                        <ul className="mt-5 space-y-1">
                            {relatedLinks.map((link) => (
                                <li key={link.url}>
                                    <a
                                        href={link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-9 items-center gap-1.5 text-sm text-white/70 transition-colors hover:text-[var(--color-accent-gold)]"
                                    >
                                        {link.label}
                                        <ExternalLink
                                            className="size-3.5 opacity-60"
                                            aria-hidden
                                        />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <ColumnTitle>Media Sosial</ColumnTitle>
                        <ul
                            className="mt-5 flex flex-wrap gap-2"
                            aria-label="Media sosial"
                        >
                            {Object.entries(footer.social_links).map(
                                ([name, url]) => (
                                    <li key={name}>
                                        <a
                                            href={url}
                                            target="_blank"
                                            rel="noreferrer"
                                            aria-label={name}
                                            className="inline-flex size-10 items-center justify-center rounded-full border border-white/12 bg-white/5 text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--color-accent-gold)]/50 hover:text-[var(--color-accent-gold)]"
                                        >
                                            {socialIcon(name)}
                                        </a>
                                    </li>
                                ),
                            )}
                            {Object.keys(footer.social_links).length === 0 && (
                                <li className="text-sm text-white/40">
                                    Belum ada tautan sosial.
                                </li>
                            )}
                        </ul>
                        <div className="mt-7 rounded-2xl border border-[var(--hairline)] bg-card p-5 text-card-foreground shadow-[0_18px_40px_-30px_rgba(0,0,0,0.6)]">
                            <RatingSummary {...rating} />
                        </div>
                    </div>
                </div>

                {widgets.length > 0 && (
                    <div className="mt-10 space-y-4">
                        {widgets.map((w, i) => (
                            <WidgetRenderer key={`ft-${i}`} widget={w} />
                        ))}
                    </div>
                )}

                <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-7 text-xs text-white/45 sm:flex-row">
                    <p>
                        © {new Date().getFullYear()} {siteName}. Hak cipta
                        dilindungi undang-undang.
                    </p>
                    <p className="tracking-[0.14em] uppercase">
                        Wilayah Bebas dari Korupsi · WBBM
                    </p>
                </div>
            </div>
        </footer>
    );
}
