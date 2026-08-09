import {
    ArrowRight,
    BadgeCheck,
    Building2,
    CalendarClock,
    ChevronDown,
    Clock,
    ExternalLink,
    Facebook,
    Globe,
    Instagram,
    Pause,
    Play,
    Scale,
    Twitter,
    Youtube,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import type { PublicUiStrings } from '@/types/public-ui-strings';
import { cn } from '@/lib/utils';

export type HeroProps = {
    enabled?: boolean;
    mediaType?: 'image' | 'video';
    image?: string;
    heading?: string;
    subheading?: string;
    ctaText?: string;
    ctaLink?: string;
    socialLinks?: Record<string, string>;
    address?: string | null;
    weekdayHours?: string | null;
    scheduleUrl?: string | null;
    /** 'home' = hero penuh dengan panel informasi, 'page' = pita ringkas. */
    variant?: 'home' | 'page';
    ui?: PublicUiStrings['hero'];
};

const SIPP_URL = 'https://sipp.pa-penajam.go.id';
const SIPP_SCHEDULE_URL = 'https://sipp.pa-penajam.go.id/list_jadwal_sidang';

function getSocialIcon(key: string) {
    const name = key.toLowerCase();

    if (name === 'facebook') {
        return <Facebook className="size-4 shrink-0" />;
    }

    if (name === 'instagram') {
        return <Instagram className="size-4 shrink-0" />;
    }

    if (name === 'youtube') {
        return <Youtube className="size-4 shrink-0" />;
    }

    if (name === 'twitter' || name === 'x') {
        return <Twitter className="size-4 shrink-0" />;
    }

    return <Globe className="size-4 shrink-0" />;
}

/** Status jam pelayanan sederhana berdasarkan waktu perangkat pengguna. */
function serviceStatus(weekdayHours: string | null | undefined, ui?: PublicUiStrings['hero']) {
    const now = new Date();
    const day = now.getDay();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const isWeekday = day >= 1 && day <= 5;
    const open = isWeekday && minutes >= 480 && minutes <= 990;

    const hours = weekdayHours?.trim() ? weekdayHours : (ui?.default_hours ?? '08.00 – 16.30');

    return {
        open,
        label: open ? (ui?.service_open ?? 'Pelayanan sedang buka') : (ui?.service_closed ?? 'Pelayanan sedang tutup'),
        detail: isWeekday ? hours : (ui?.reopens_weekday ?? 'Buka kembali Senin, :hours').replace(':hours', hours),
    };
}

/** Judul dengan kata terakhir disorot gold. */
function SplitHeading({ text }: { text: string }) {
    const words = text.trim().split(' ');
    const last = words.pop();

    return (
        <>
            {words.join(' ')}{' '}
            <span className="underline-gold text-white">{last}</span>
        </>
    );
}

/**
 * Hero publik berlapis: latar hijau pekat + motif geometris, judul display,
 * CTA, dan panel informasi layanan (khusus beranda).
 */
export function Hero({
    mediaType = 'image',
    image,
    heading,
    subheading,
    ctaText,
    ctaLink,
    socialLinks,
    address,
    weekdayHours,
    scheduleUrl,
    variant = 'page',
    ui,
}: HeroProps) {
    const reduce = useReducedMotion();
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [videoPaused, setVideoPaused] = useState(Boolean(reduce));
    const hasImage = Boolean(image && image.trim() !== '');
    const isHome = variant === 'home';
    const status = serviceStatus(weekdayHours, ui);
    const title = heading?.trim() ? heading : (ui?.default_heading ?? '');
    const subtitle = subheading?.trim() ? subheading : (ui?.default_subheading ?? '');

    const rise = (delay: number, initialOpacity = 0) =>
        reduce
            ? {}
            : {
                  initial: { opacity: initialOpacity, y: 22 },
                  animate: { opacity: 1, y: 0 },
                  transition: {
                      duration: 0.7,
                      delay,
                      ease: [0.22, 1, 0.36, 1] as const,
                  },
              };

    return (
        <section
            aria-label="Hero"
            data-testid="hero-section"
            className={
                isHome
                    ? 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] pb-16 text-white sm:pb-20 md:pb-24'
                    : 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] text-white'
            }
        >
            {/* Media */}
            {hasImage && mediaType === 'video' ? (
                <>
                    <video
                        ref={videoRef}
                        src={image}
                        muted
                        playsInline
                        autoPlay={!reduce}
                        loop
                        onPlay={() => setVideoPaused(false)}
                        onPause={() => setVideoPaused(true)}
                        className="mask-fade-left absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-30 md:w-[62%]"
                    />
                    <button
                        type="button"
                        onClick={() => {
                            const video = videoRef.current;

                            if (!video) {
                                return;
                            }

                            if (video.paused) {
                                void video.play();
                                setVideoPaused(false);
                            } else {
                                video.pause();
                                setVideoPaused(true);
                            }
                        }}
                        aria-pressed={videoPaused}
                        aria-label={
                            videoPaused
                                ? 'Putar video latar'
                                : 'Jeda video latar'
                        }
                        className="absolute top-4 right-4 z-20 flex size-11 items-center justify-center rounded-full bg-[var(--brand-forest-ink)]/90 text-white transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
                    >
                        {videoPaused ? (
                            <Play className="size-4" aria-hidden />
                        ) : (
                            <Pause className="size-4" aria-hidden />
                        )}
                    </button>
                </>
            ) : hasImage ? (
                <img
                    src={image}
                    alt=""
                    loading="eager"
                    className="mask-fade-left absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-30 md:w-[62%]"
                />
            ) : null}

            {/* Lapisan warna & ornamen */}
            <div
                aria-hidden
                className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_8%_0%,var(--brand-forest)_0%,transparent_60%)]"
            />
            <div
                aria-hidden
                className="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute -top-32 -left-24 -z-10 size-[28rem] rounded-full bg-[var(--color-accent-gold)]/12 blur-[100px]"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute right-1/3 -bottom-40 -z-10 size-[26rem] rounded-full bg-[var(--color-accent-orange)]/10 blur-[110px]"
            />

            <div
                className={
                    isHome
                        ? 'mx-auto grid w-full max-w-7xl gap-9 px-5 pt-12 sm:gap-10 sm:px-8 sm:pt-16 md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-8 md:pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-10 lg:pt-24'
                        : 'mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 md:py-11 lg:px-10'
                }
            >
                <div>
                    {isHome ? (
                        <m.div
                            {...rise(0)}
                            className="inline-flex items-center gap-2.5 rounded-full border border-[var(--color-accent-gold)]/35 bg-white/[0.06] px-4 py-1.5 text-[0.7rem] font-semibold tracking-[0.16em] text-[var(--color-accent-gold)] uppercase backdrop-blur-sm"
                        >
                            <BadgeCheck className="size-4 shrink-0" />
                            Berpredikat Informatif
                        </m.div>
                    ) : (
                        <m.span
                            {...rise(0)}
                            aria-hidden
                            className="rule-gold block h-px w-10 rounded-full"
                        />
                    )}

                    <m.h1
                        {...rise(0.08, 0.01)}
                        className={
                            isHome
                                ? 'mt-7 max-w-2xl font-display text-[2.5rem] leading-[1.02] font-semibold tracking-[-0.02em] text-balance text-white sm:text-6xl lg:text-[4.25rem]'
                                : 'mt-4 max-w-3xl font-display text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.01em] text-white sm:text-3xl md:text-4xl'
                        }
                    >
                        {isHome ? <SplitHeading text={title} /> : title}
                    </m.h1>

                    <m.p
                        {...rise(0.16)}
                        className={
                            isHome
                                ? 'mt-6 max-w-xl text-base leading-relaxed text-white/75 md:text-lg'
                                : 'mt-3 max-w-2xl text-sm leading-relaxed text-white/70 md:text-base'
                        }
                    >
                        {subtitle}
                    </m.p>

                    <m.div
                        {...rise(0.24)}
                        className={cn(
                            'mt-9 flex flex-wrap items-center gap-3',
                            !isHome && 'hidden',
                        )}
                    >
                        <a
                            href={
                                ctaText && ctaLink
                                    ? ctaLink
                                    : 'https://ecourt.mahkamahagung.go.id'
                            }
                            data-testid="hero-primary-cta"
                            className="group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[var(--color-accent-gold)] px-6 text-center text-sm font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:bg-[color-mix(in_oklab,var(--accent-gold)_82%,var(--accent-orange))] hover:shadow-[0_16px_34px_-18px_rgba(200,145,47,0.9)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--brand-forest-ink)] focus-visible:outline-none sm:w-auto"
                        >
                            {ctaText?.trim()
                                ? ctaText
                                : 'Ajukan Perkara via E-Court'}
                            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                        </a>
                        <a
                            href={SIPP_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="hero-sipp-cta"
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-white/25 px-6 text-center text-sm font-semibold text-white transition-colors duration-300 hover:border-white/60 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none sm:w-auto"
                        >
                            <Scale className="size-4" aria-hidden />
                            Cari Informasi Perkara
                        </a>
                    </m.div>

                    {isHome &&
                        socialLinks &&
                        Object.keys(socialLinks).length > 0 && (
                            <m.div
                                {...rise(0.32)}
                                className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3"
                            >
                                <span className="text-[0.7rem] font-semibold tracking-[0.18em] text-white/60 uppercase">
                                    Ikuti kami
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    {Object.entries(socialLinks).map(
                                        ([name, url]) => (
                                            <a
                                                key={name}
                                                href={url}
                                                target="_blank"
                                                rel="noreferrer"
                                                aria-label={name}
                                                className="inline-flex size-10 items-center justify-center rounded-full border border-white/12 bg-white/5 text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--color-accent-gold)]/50 hover:text-[var(--color-accent-gold)]"
                                            >
                                                {getSocialIcon(name)}
                                            </a>
                                        ),
                                    )}
                                </div>
                            </m.div>
                        )}
                </div>

                {isHome && (
                    <m.aside
                        {...(reduce
                            ? {}
                            : {
                                  initial: { opacity: 0, y: 34 },
                                  animate: { opacity: 1, y: 0 },
                                  transition: {
                                      duration: 0.8,
                                      delay: 0.3,
                                      ease: [0.22, 1, 0.36, 1] as const,
                                  },
                              })}
                        aria-label="Informasi layanan hari ini"
                        data-testid="hero-info-panel"
                        className="relative rounded-[1.75rem] border border-white/12 bg-white/[0.07] p-6 backdrop-blur-md md:p-8"
                    >
                        <span
                            aria-hidden
                            className="rule-gold absolute inset-x-8 top-0 h-px"
                        />
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-white/60 uppercase">
                                    Status hari ini
                                </p>
                                <p className="mt-2 font-display text-xl font-semibold text-white">
                                    {status.label}
                                </p>
                            </div>
                            <span
                                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                                    status.open
                                        ? 'bg-[var(--color-accent-gold)]/20 text-[var(--color-accent-gold)]'
                                        : 'bg-white/10 text-white/70'
                                }`}
                            >
                                <span
                                    className={`size-2 rounded-full ${status.open ? 'bg-[var(--color-accent-gold)]' : 'bg-white/50'}`}
                                />
                                {status.open ? 'BUKA' : 'TUTUP'}
                            </span>
                        </div>

                        <p className="mt-3 inline-flex items-center gap-2 text-sm text-white/65">
                            <Clock className="size-4 shrink-0" aria-hidden />
                            {status.detail}
                        </p>

                        <div className="mt-7 space-y-2.5">
                            {[
                                {
                                    label: 'Jadwal Sidang Hari Ini',
                                    caption: 'Data langsung dari SIPP',
                                    href: scheduleUrl?.trim()
                                        ? scheduleUrl
                                        : SIPP_SCHEDULE_URL,
                                    icon: CalendarClock,
                                },
                                {
                                    label: 'Alamat & Lokasi Kantor',
                                    caption: address?.trim()
                                        ? address
                                        : 'Jl. Propinsi, Penajam',
                                    href: '#kontak',
                                    icon: Building2,
                                },
                            ].map((row) => {
                                const Icon = row.icon;

                                return (
                                    <a
                                        key={row.label}
                                        href={row.href}
                                        target={
                                            row.href.startsWith('http')
                                                ? '_blank'
                                                : undefined
                                        }
                                        rel={
                                            row.href.startsWith('http')
                                                ? 'noopener noreferrer'
                                                : undefined
                                        }
                                        className="group flex items-center gap-4 rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3.5 transition-all duration-300 hover:border-[var(--color-accent-gold)]/40 hover:bg-white/[0.09]"
                                    >
                                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-gold)]/15 text-[var(--color-accent-gold)]">
                                            <Icon
                                                className="size-5"
                                                aria-hidden
                                            />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold text-white">
                                                {row.label}
                                            </span>
                                            <span className="block text-xs text-white/55">
                                                {row.caption}
                                            </span>
                                        </span>
                                        <ExternalLink className="size-4 shrink-0 text-white/35 transition-colors group-hover:text-[var(--color-accent-gold)]" />
                                    </a>
                                );
                            })}
                        </div>
                    </m.aside>
                )}
            </div>

            {isHome && (
                <div
                    aria-hidden
                    className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 text-white/40 md:flex"
                >
                    <span className="text-[0.65rem] tracking-[0.2em] uppercase">
                        {ui?.scroll_hint ?? 'Gulir'}
                    </span>
                    <ChevronDown className="size-4 motion-safe:animate-pulse" />
                </div>
            )}
        </section>
    );
}
