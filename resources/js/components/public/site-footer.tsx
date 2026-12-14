import {
    ArrowUpRight,
    Clock,
    ExternalLink,
    Facebook,
    Globe,
    Instagram,
    Mail,
    MapPin,
    MessageSquareWarning,
    Phone,
    Scale,
    Star,
} from 'lucide-react';
import { RatingSummary } from '@/components/public/rating-summary';
import { WidgetRenderer } from '@/components/public/widget-renderer';
import type { WidgetItem } from '@/components/public/widget-renderer';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import type { PublicUiStrings } from '@/types/public-ui-strings';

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
        maps_embed?: string | null;
        service_hours?: { label: string; hours: string }[];
        cta?: {
            eyebrow?: string | null;
            title?: string | null;
            subtitle?: string | null;
            ecourt?: string | null;
            complaint?: string | null;
        };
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
    ecourtUrl?: string;
    ui?: PublicUiStrings['footer'];
    className?: string;
};

const SIWAS_URL = 'https://siwas.mahkamahagung.go.id';

function socialIcon(key: string) {
    const name = key.toLowerCase();

    if (name === 'facebook') {
        return <Facebook className="size-4" />;
    }

    if (name === 'instagram') {
        return <Instagram className="size-4" />;
    }

    if (name === 'youtube') {
        return <Globe className="size-4" />;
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

function CtaBand({
    ecourtUrl,
    cta,
    ui,
}: {
    ecourtUrl: string;
    cta?: SiteFooterProps['footer']['cta'];
    ui?: PublicUiStrings['footer'];
}) {
    return (
        <div className="mx-auto -mt-8 max-w-7xl px-5 sm:px-8 md:-mt-10 lg:px-10">
            <div
                data-testid="footer-cta-band"
                className="relative isolate overflow-hidden rounded-[1.5rem] bg-[var(--brand-forest)] px-7 py-8 shadow-[0_30px_60px_-40px_rgba(16,40,24,0.9)] md:px-12 md:py-10"
            >
                <span
                    aria-hidden
                    className="motif-geometric-gold pointer-events-none absolute inset-0 opacity-[0.1]"
                />
                <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="max-w-xl">
                        <p className="text-[0.65rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                            {cta?.eyebrow?.trim() ||
                                ui?.cta_eyebrow ||
                                'Mulai layanan'}
                        </p>
                        <h2 className="mt-2 font-display text-2xl leading-tight font-semibold text-white md:text-3xl">
                            {cta?.title?.trim() || ui?.cta_title || ''}
                        </h2>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        <a
                            href={ecourtUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="footer-cta-ecourt"
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-accent-gold)] px-6 text-center text-sm font-bold text-[var(--color-accent-gold-foreground)] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                        >
                            <Scale className="size-4" aria-hidden />
                            {cta?.ecourt?.trim() ||
                                ui?.cta_ecourt ||
                                'Daftar via E-Court'}
                        </a>
                        <a
                            href={SIWAS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="footer-cta-siwas"
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/25 px-6 text-center text-sm font-semibold text-white transition-colors duration-300 hover:border-white/60 hover:bg-white/10 sm:w-auto"
                        >
                            <MessageSquareWarning
                                className="size-4"
                                aria-hidden
                            />
                            {cta?.complaint?.trim() ||
                                ui?.cta_complaint ||
                                'Sampaikan Pengaduan'}
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}

function RatingCard({
    rating,
    ui,
}: {
    rating: SiteFooterProps['rating'];
    ui?: PublicUiStrings['footer'];
}) {
    const average =
        rating.criteria.length > 0
            ? rating.criteria.reduce(
                  (total, criterion) => total + criterion.average,
                  0,
              ) / rating.criteria.length
            : 0;

    return (
        <div
            data-testid="footer-rating"
            className="mt-6 rounded-2xl border border-white/12 bg-white/[0.05] p-5"
        >
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--color-accent-gold)] uppercase">
                {ui?.rating_eyebrow ?? 'Penilaian pengunjung'}
            </p>
            <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-3xl font-semibold text-white tabular-nums">
                    {average.toFixed(1)}
                </span>
                <span className="text-sm text-white/50">
                    {ui?.rating_scale ?? '/ 5.0'}
                </span>
            </div>
            <p className="mt-1 text-xs text-white/50">
                {(
                    ui?.rating_respondents ??
                    ':count penilai telah memberi masukan.'
                ).replace(':count', String(rating.totalRespondents))}
            </p>
            <Dialog>
                <DialogTrigger
                    data-testid="footer-rating-trigger"
                    className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]"
                >
                    <Star className="size-3.5" aria-hidden />
                    {ui?.rate_service ?? 'Beri penilaian'}
                </DialogTrigger>
                <DialogContent className="max-h-[85vh] overflow-y-auto bg-[var(--paper)] sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="font-display text-xl">
                            {ui?.rate_dialog_title ?? 'Penilaian layanan'}
                        </DialogTitle>
                    </DialogHeader>
                    <RatingSummary {...rating} />
                </DialogContent>
            </Dialog>
        </div>
    );
}

/**
 * Footer portal: pita CTA melayang, kolom kontak/jam/menu/tautan, peta, dan penilaian.
 */
export function SiteFooter({
    footer,
    footerMenu = [],
    relatedLinks = [],
    rating,
    widgets = [],
    siteName = 'Pengadilan Agama Penajam',
    currentPath,
    ecourtUrl = 'https://ecourt.mahkamahagung.go.id',
    ui,
    className,
}: SiteFooterProps) {
    const serviceHours = footer.service_hours ?? [];
    const mapsEmbed = footer.maps_embed;

    return (
        <footer
            id="kontak"
            data-testid="site-footer"
            className={cn(
                'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] pt-20 text-white md:pt-24',
                className,
            )}
        >
            <div
                aria-hidden
                className="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.05]"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute -top-28 left-1/4 -z-10 size-80 rounded-full bg-[var(--color-accent-gold)]/10 blur-[100px]"
            />

            <CtaBand ecourtUrl={ecourtUrl} cta={footer.cta} ui={ui} />

            <div className="mx-auto max-w-7xl px-5 pt-16 pb-12 sm:px-8 md:pt-20 lg:px-10">
                <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.15fr_0.85fr_0.85fr_1.15fr]">
                    <div>
                        <h2 className="font-display text-xl leading-tight font-semibold">
                            {siteName}
                        </h2>
                        <p className="mt-1 text-xs font-semibold tracking-[0.16em] text-[var(--color-accent-gold)] uppercase">
                            {ui?.institution_subtitle ??
                                'Mahkamah Agung Republik Indonesia'}
                        </p>
                        {footer.text && (
                            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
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
                                        data-testid="footer-phone"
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
                                        data-testid="footer-email"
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

                        <ul
                            className="mt-7 flex flex-wrap gap-2"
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
                                            data-testid={`footer-social-${name}`}
                                            className="inline-flex size-10 items-center justify-center rounded-full border border-white/12 bg-white/5 text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--color-accent-gold)]/50 hover:text-[var(--color-accent-gold)]"
                                        >
                                            {socialIcon(name)}
                                        </a>
                                    </li>
                                ),
                            )}
                        </ul>
                    </div>

                    <div>
                        <ColumnTitle>{ui?.navigation ?? 'Menu'}</ColumnTitle>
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

                        <div className="mt-8">
                            <ColumnTitle>
                                {ui?.related_links ?? 'Tautan Terkait'}
                            </ColumnTitle>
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
                    </div>

                    <div>
                        <ColumnTitle>
                            {ui?.service_hours ?? 'Jam Pelayanan'}
                        </ColumnTitle>
                        <ul
                            className="mt-5 space-y-2.5"
                            data-testid="footer-service-hours"
                        >
                            {serviceHours.map((row) => {
                                const closed =
                                    row.hours.trim().toLowerCase() === 'tutup';

                                return (
                                    <li
                                        key={row.label}
                                        className="flex items-baseline justify-between gap-3 border-b border-white/8 pb-2 text-sm"
                                    >
                                        <span className="text-white/60">
                                            {row.label}
                                        </span>
                                        <span
                                            className={cn(
                                                'font-semibold tabular-nums',
                                                closed
                                                    ? 'text-white/60'
                                                    : 'text-[var(--color-accent-gold)]',
                                            )}
                                        >
                                            {row.hours}
                                        </span>
                                    </li>
                                );
                            })}
                            {serviceHours.length === 0 && (
                                <li className="text-sm text-white/40">
                                    Jadwal belum diatur.
                                </li>
                            )}
                        </ul>
                        <p className="mt-4 inline-flex items-center gap-2 text-xs text-white/45">
                            <Clock className="size-3.5" aria-hidden />
                            Waktu Indonesia Tengah (WITA)
                        </p>
                    </div>

                    <div>
                        <ColumnTitle>{ui?.map ?? 'Lokasi Kantor'}</ColumnTitle>
                        {mapsEmbed &&
                        mapsEmbed.toLowerCase().startsWith('https://') ? (
                            <iframe
                                src={mapsEmbed}
                                title="Peta lokasi kantor"
                                loading="lazy"
                                sandbox="allow-scripts allow-same-origin"
                                referrerPolicy="no-referrer-when-downgrade"
                                data-testid="footer-map"
                                className="mt-5 h-44 w-full rounded-2xl border border-white/10 grayscale-[35%]"
                            />
                        ) : (
                            <p className="mt-5 text-sm text-white/40">
                                Peta belum diatur.
                            </p>
                        )}
                        {footer.address && (
                            <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(footer.address)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-testid="footer-directions"
                                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent-gold)] transition-transform duration-300 hover:translate-x-0.5"
                            >
                                Buka petunjuk arah
                                <ArrowUpRight
                                    className="size-3.5"
                                    aria-hidden
                                />
                            </a>
                        )}
                        <RatingCard rating={rating} ui={ui} />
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
                        {(
                            ui?.copyright ??
                            '© :year :site. Hak cipta dilindungi.'
                        )
                            .replace(':year', String(new Date().getFullYear()))
                            .replace(':site', siteName)}
                    </p>
                    <div className="flex items-center gap-4">
                        <a
                            href="/galeri"
                            data-testid="footer-gallery-link"
                            className="transition-colors hover:text-[var(--color-accent-gold)]"
                        >
                            Galeri
                        </a>
                        <a
                            href="/peta-situs"
                            data-testid="footer-sitemap-link"
                            className="transition-colors hover:text-[var(--color-accent-gold)]"
                        >
                            Peta Situs
                        </a>
                        <span className="tracking-[0.14em] uppercase">
                            Wilayah Bebas dari Korupsi · WBBM
                        </span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
