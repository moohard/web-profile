import { ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { RatingSummary } from '@/components/public/rating-summary';
import { WidgetRenderer } from '@/components/public/widget-renderer';
import type { WidgetItem } from '@/components/public/widget-renderer';
import { Separator } from '@/components/ui/separator';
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

/**
 * Footer multi-kolom portal (kontak, menu, tautan terkait, sosial + rating).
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
            className={cn(
                'border-t bg-primary text-primary-foreground',
                className,
            )}
        >
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-3">
                        <h2 className="text-base font-bold">{siteName}</h2>
                        {footer.text && (
                            <p className="text-sm text-primary-foreground/85">
                                {footer.text}
                            </p>
                        )}
                        <ul className="space-y-2 text-sm text-primary-foreground/90">
                            {footer.address && (
                                <li className="flex gap-2">
                                    <MapPin
                                        className="mt-0.5 size-4 shrink-0"
                                        aria-hidden
                                    />
                                    <span>{footer.address}</span>
                                </li>
                            )}
                            {footer.phone && (
                                <li>
                                    <a
                                        href={`tel:${footer.phone.replace(/\s/g, '')}`}
                                        className="inline-flex min-h-11 items-center gap-2 hover:underline"
                                    >
                                        <Phone
                                            className="size-4 shrink-0"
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
                                        className="inline-flex min-h-11 items-center gap-2 hover:underline"
                                    >
                                        <Mail
                                            className="size-4 shrink-0"
                                            aria-hidden
                                        />
                                        {footer.email}
                                    </a>
                                </li>
                            )}
                        </ul>
                    </div>

                    <div>
                        <h2 className="mb-3 text-sm font-bold tracking-wide uppercase">
                            Menu
                        </h2>
                        <ul className="space-y-1">
                            {footerMenu.map((item, i) => (
                                <li key={`${item.label}-${i}`}>
                                    <a
                                        href={item.url ?? '#'}
                                        aria-current={
                                            item.url === currentPath
                                                ? 'page'
                                                : undefined
                                        }
                                        className="inline-flex min-h-11 items-center text-sm text-primary-foreground/90 hover:underline"
                                    >
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                            {footerMenu.length === 0 && (
                                <li className="text-sm text-primary-foreground/60">
                                    Belum ada menu footer.
                                </li>
                            )}
                        </ul>
                    </div>

                    <div>
                        <h2 className="mb-3 text-sm font-bold tracking-wide uppercase">
                            Tautan Terkait
                        </h2>
                        <ul className="space-y-1">
                            {relatedLinks.map((link) => (
                                <li key={link.url}>
                                    <a
                                        href={link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-primary-foreground/90 hover:underline"
                                    >
                                        {link.label}
                                        <ExternalLink
                                            className="size-3.5 opacity-70"
                                            aria-hidden
                                        />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h2 className="mb-3 text-sm font-bold tracking-wide uppercase">
                            Media Sosial
                        </h2>
                        <ul
                            className="flex flex-wrap gap-2"
                            aria-label="Media sosial"
                        >
                            {Object.entries(footer.social_links).map(
                                ([name, url]) => (
                                    <li key={name}>
                                        <a
                                            href={url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex min-h-11 items-center rounded-md border border-primary-foreground/25 px-3 text-sm capitalize hover:bg-primary-foreground/10"
                                        >
                                            {name}
                                        </a>
                                    </li>
                                ),
                            )}
                            {Object.keys(footer.social_links).length === 0 && (
                                <li className="text-sm text-primary-foreground/60">
                                    Belum ada tautan sosial.
                                </li>
                            )}
                        </ul>
                        <div className="mt-6 rounded-lg bg-card p-4 text-card-foreground shadow-sm">
                            <RatingSummary {...rating} />
                        </div>
                    </div>
                </div>

                {widgets.length > 0 && (
                    <div className="mt-8 space-y-4">
                        {widgets.map((w, i) => (
                            <WidgetRenderer key={`ft-${i}`} widget={w} />
                        ))}
                    </div>
                )}

                <Separator className="my-8 bg-primary-foreground/20" />
                <p className="text-center text-xs text-primary-foreground/70">
                    © {new Date().getFullYear()} {siteName}. Hak cipta
                    dilindungi undang-undang.
                </p>
            </div>
        </footer>
    );
}
