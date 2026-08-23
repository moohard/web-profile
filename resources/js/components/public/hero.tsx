import {
    ArrowRight,
    BadgeCheck,
    Building2,
    CalendarClock,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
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
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroBannerItem } from '@/layouts/public-layout';
import type { PublicUiStrings } from '@/types/public-ui-strings';
import { cn } from '@/lib/utils';

export type { HeroBannerItem };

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
    banners?: HeroBannerItem[];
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
 * Hero publik berlapis: Carousel Banner dinamis, latar hijau pekat + motif geometris,
 * judul display, CTA responsif, dan panel informasi layanan.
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
    banners = [],
}: HeroProps) {
    const reduce = useReducedMotion();
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [videoPaused, setVideoPaused] = useState(Boolean(reduce));
    const isHome = variant === 'home';
    const status = serviceStatus(weekdayHours, ui);

    const hasBanners = isHome && Array.isArray(banners) && banners.length > 0;
    const bannerCount = hasBanners ? banners.length : 1;

    const [currentSlide, setCurrentSlide] = useState(0);
    const [direction, setDirection] = useState(1);
    const [isPlaying, setIsPlaying] = useState(!reduce);
    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    // Touch swipe handling
    const touchStartX = useRef<number | null>(null);
    const touchEndX = useRef<number | null>(null);

    const activeBanner = hasBanners ? banners[currentSlide] : null;

    const currentTitle = activeBanner?.title?.trim()
        ? activeBanner.title
        : heading?.trim()
          ? heading
          : (ui?.default_heading ?? '');

    const currentSubtitle = activeBanner?.subtitle?.trim()
        ? activeBanner.subtitle
        : subheading?.trim()
          ? subheading
          : (ui?.default_subheading ?? '');

    const currentEyebrow = activeBanner?.eyebrow?.trim()
        ? activeBanner.eyebrow
        : 'Berpredikat Informatif';

    const currentCtaText = activeBanner?.cta_text?.trim()
        ? activeBanner.cta_text
        : ctaText?.trim()
          ? ctaText
          : 'Ajukan Perkara via E-Court';

    const currentCtaLink = activeBanner?.cta_link?.trim()
        ? activeBanner.cta_link
        : ctaLink?.trim()
          ? ctaLink
          : 'https://ecourt.mahkamahagung.go.id';

    const currentSecondaryCtaText = activeBanner?.secondary_cta_text?.trim()
        ? activeBanner.secondary_cta_text
        : 'Cari Informasi Perkara';

    const currentSecondaryCtaLink = activeBanner?.secondary_cta_link?.trim()
        ? activeBanner.secondary_cta_link
        : SIPP_URL;

    const activeImage = activeBanner?.image_path?.trim() ? activeBanner.image_path : image;
    const activeMediaType = activeBanner?.media_type ?? mediaType;
    const hasMedia = Boolean(activeImage && activeImage.trim() !== '');

    const nextSlide = useCallback(() => {
        if (!hasBanners || bannerCount <= 1) {
            return;
        }
        setDirection(1);
        setCurrentSlide((prev) => (prev + 1) % bannerCount);
    }, [hasBanners, bannerCount]);

    const prevSlide = useCallback(() => {
        if (!hasBanners || bannerCount <= 1) {
            return;
        }
        setDirection(-1);
        setCurrentSlide((prev) => (prev - 1 + bannerCount) % bannerCount);
    }, [hasBanners, bannerCount]);

    const goToSlide = useCallback(
        (index: number) => {
            if (index === currentSlide) {
                return;
            }
            setDirection(index > currentSlide ? 1 : -1);
            setCurrentSlide(index);
        },
        [currentSlide],
    );

    // Autoplay interval timer (6.5s)
    useEffect(() => {
        if (!hasBanners || bannerCount <= 1 || !isPlaying || isHovered || isFocused || reduce) {
            return;
        }

        const timer = setInterval(() => {
            nextSlide();
        }, 6500);

        return () => clearInterval(timer);
    }, [hasBanners, bannerCount, isPlaying, isHovered, isFocused, reduce, nextSlide]);

    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0].clientX;
        touchEndX.current = null;
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        touchEndX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = () => {
        if (touchStartX.current === null || touchEndX.current === null) {
            return;
        }
        const deltaX = touchStartX.current - touchEndX.current;
        const minSwipeDistance = 45;

        if (deltaX > minSwipeDistance) {
            nextSlide();
        } else if (deltaX < -minSwipeDistance) {
            prevSlide();
        }
        touchStartX.current = null;
        touchEndX.current = null;
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            prevSlide();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            nextSlide();
        }
    };

    const slideVariants = {
        enter: (dir: number) =>
            reduce
                ? { opacity: 0 }
                : {
                      opacity: 0,
                      x: dir > 0 ? 28 : -28,
                  },
        center: {
            opacity: 1,
            x: 0,
            transition: {
                duration: reduce ? 0.2 : 0.45,
                ease: [0.22, 1, 0.36, 1],
            },
        },
        exit: (dir: number) =>
            reduce
                ? { opacity: 0 }
                : {
                      opacity: 0,
                      x: dir > 0 ? -28 : 28,
                      transition: {
                          duration: 0.3,
                          ease: [0.22, 1, 0.36, 1],
                      },
                  },
    };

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
            role={hasBanners && bannerCount > 1 ? 'region' : undefined}
            aria-roledescription={hasBanners && bannerCount > 1 ? 'carousel' : undefined}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onKeyDown={handleKeyDown}
            tabIndex={hasBanners && bannerCount > 1 ? 0 : undefined}
            className={
                isHome
                    ? 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] pb-16 text-white sm:pb-20 md:pb-24 focus-visible:outline-none'
                    : 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] text-white'
            }
        >
            {/* Background Media with smooth cross-fade */}
            {hasMedia && activeMediaType === 'video' ? (
                <>
                    <video
                        ref={videoRef}
                        src={activeImage}
                        muted
                        playsInline
                        autoPlay={!reduce}
                        loop
                        onPlay={() => setVideoPaused(false)}
                        onPause={() => setVideoPaused(true)}
                        className="mask-fade-left absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-40 md:w-[64%]"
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
                        aria-label={videoPaused ? 'Putar video latar' : 'Jeda video latar'}
                        className="absolute top-4 right-4 z-20 flex size-11 items-center justify-center rounded-full bg-[var(--brand-forest-ink)]/90 text-white transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
                    >
                        {videoPaused ? (
                            <Play className="size-4" aria-hidden />
                        ) : (
                            <Pause className="size-4" aria-hidden />
                        )}
                    </button>
                </>
            ) : (
                <div
                    aria-hidden
                    className="mask-fade-left absolute inset-y-0 right-0 -z-10 h-full w-full overflow-hidden md:w-[64%]"
                >
                    <AnimatePresence mode="wait">
                        {hasMedia && (
                            <m.img
                                key={activeImage}
                                src={activeImage}
                                alt=""
                                loading="eager"
                                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                                animate={{ opacity: 0.45, scale: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{
                                    duration: reduce ? 0.2 : 0.55,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full w-full object-cover object-center"
                            />
                        )}
                    </AnimatePresence>
                </div>
            )}

            {/* Lapisan warna & ornamen visual */}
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
                <div
                    aria-live={isPlaying ? 'off' : 'polite'}
                    className="relative min-w-0"
                >
                    <AnimatePresence mode="wait" initial={false} custom={direction}>
                        <m.div
                            key={hasBanners ? (activeBanner?.id ?? currentSlide) : 'static-hero'}
                            custom={direction}
                            variants={slideVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                        >
                            {isHome ? (
                                <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--color-accent-gold)]/35 bg-white/[0.06] px-4 py-1.5 text-xs font-semibold tracking-[0.16em] text-[var(--color-accent-gold)] uppercase backdrop-blur-sm">
                                    <BadgeCheck className="size-4 shrink-0" />
                                    {currentEyebrow}
                                </div>
                            ) : (
                                <span
                                    aria-hidden
                                    className="rule-gold block h-px w-10 rounded-full"
                                />
                            )}

                            <h1
                                className={
                                    isHome
                                        ? 'mt-6 max-w-2xl font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.06] font-semibold tracking-[-0.02em] text-balance text-white sm:text-5xl lg:text-6xl'
                                        : 'mt-4 max-w-3xl font-display text-[clamp(1.5rem,3.5vw,2.25rem)] leading-[1.15] font-semibold tracking-[-0.01em] text-white sm:text-3xl md:text-4xl'
                                }
                            >
                                {isHome ? <SplitHeading text={currentTitle} /> : currentTitle}
                            </h1>

                            <p
                                className={
                                    isHome
                                        ? 'mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg'
                                        : 'mt-3 max-w-2xl text-sm leading-relaxed text-white/70 md:text-base'
                                }
                            >
                                {currentSubtitle}
                            </p>

                            <div
                                className={cn(
                                    'mt-8 flex flex-wrap items-center gap-3',
                                    !isHome && 'hidden',
                                )}
                            >
                                <a
                                    href={currentCtaLink}
                                    data-testid="hero-primary-cta"
                                    target={currentCtaLink.startsWith('http') ? '_blank' : undefined}
                                    rel={currentCtaLink.startsWith('http') ? 'noopener noreferrer' : undefined}
                                    className="group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[var(--color-accent-gold)] px-6 text-center text-sm font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:bg-[color-mix(in_oklab,var(--accent-gold)_82%,var(--accent-orange))] hover:shadow-[0_16px_34px_-18px_rgba(200,145,47,0.9)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--brand-forest-ink)] focus-visible:outline-none sm:w-auto"
                                >
                                    {currentCtaText}
                                    <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                                </a>
                                <a
                                    href={currentSecondaryCtaLink}
                                    target={currentSecondaryCtaLink.startsWith('http') ? '_blank' : undefined}
                                    rel={currentSecondaryCtaLink.startsWith('http') ? 'noopener noreferrer' : undefined}
                                    data-testid="hero-sipp-cta"
                                    className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-white/25 px-6 text-center text-sm font-semibold text-white transition-colors duration-300 hover:border-white/60 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none sm:w-auto"
                                >
                                    <Scale className="size-4" aria-hidden />
                                    {currentSecondaryCtaText}
                                </a>
                            </div>
                        </m.div>
                    </AnimatePresence>

                    {/* Carousel Controls for Multi-banner mode */}
                    {hasBanners && bannerCount > 1 && (
                        <div
                            className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4"
                            aria-label="Navigasi banner hero"
                        >
                            {/* Slide indicators / pagination */}
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold tracking-wider text-[var(--color-accent-gold)]">
                                    {String(currentSlide + 1).padStart(2, '0')}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {banners.map((item, idx) => {
                                        const isActive = idx === currentSlide;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => goToSlide(idx)}
                                                aria-label={`Buka slide banner ${idx + 1} dari ${bannerCount}: ${item.title}`}
                                                aria-current={isActive ? 'true' : 'false'}
                                                className={cn(
                                                    'h-2 rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none',
                                                    isActive
                                                        ? 'w-7 bg-[var(--color-accent-gold)] shadow-[0_0_8px_rgba(212,160,23,0.6)]'
                                                        : 'w-2 bg-white/30 hover:bg-white/60',
                                                )}
                                            />
                                        );
                                    })}
                                </div>
                                <span className="text-xs font-medium text-white/50">
                                    / {String(bannerCount).padStart(2, '0')}
                                </span>
                            </div>

                            {/* Arrow buttons & Autoplay toggle */}
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setIsPlaying((prev) => !prev)}
                                    aria-pressed={!isPlaying}
                                    aria-label={
                                        isPlaying
                                            ? 'Jeda putar otomatis banner'
                                            : 'Lanjutkan putar otomatis banner'
                                    }
                                    className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-[var(--color-accent-gold)] hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
                                >
                                    {isPlaying ? (
                                        <Pause className="size-3.5" aria-hidden />
                                    ) : (
                                        <Play className="size-3.5" aria-hidden />
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={prevSlide}
                                    aria-label="Slide banner sebelumnya"
                                    className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-[var(--color-accent-gold)] hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
                                >
                                    <ChevronLeft className="size-4" aria-hidden />
                                </button>
                                <button
                                    type="button"
                                    onClick={nextSlide}
                                    aria-label="Slide banner berikutnya"
                                    className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:border-[var(--color-accent-gold)] hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
                                >
                                    <ChevronRight className="size-4" aria-hidden />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Social Media Links */}
                    {isHome && socialLinks && Object.keys(socialLinks).length > 0 && (
                        <m.div
                            {...rise(0.32)}
                            className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2.5"
                        >
                            <span className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">
                                Ikuti kami
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                {Object.entries(socialLinks).map(([name, url]) => (
                                    <a
                                        key={name}
                                        href={url}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label={`Media sosial ${name} Pengadilan Agama Penajam`}
                                        className="inline-flex size-10 items-center justify-center rounded-full border border-white/12 bg-white/5 text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--color-accent-gold)]/50 hover:text-[var(--color-accent-gold)]"
                                    >
                                        {getSocialIcon(name)}
                                    </a>
                                ))}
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
                                <p className="text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">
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
                    <span className="text-xs font-semibold tracking-[0.2em] text-white/50 uppercase">
                        {ui?.scroll_hint ?? 'Gulir'}
                    </span>
                    <ChevronDown className="size-4 motion-safe:animate-pulse" />
                </div>
            )}
        </section>
    );
}

