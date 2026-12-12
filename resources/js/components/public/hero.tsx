import {
    ArrowRight,
    BadgeCheck,
    ChevronLeft,
    ChevronRight,
    Pause,
    Play,
} from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import type { Variants } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroBannerItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import type { PublicUiStrings } from '@/types/public-ui-strings';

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
    /** 'home' = hero penuh dengan banner slider, 'page' = pita ringkas. */
    variant?: 'home' | 'page';
    ui?: PublicUiStrings['hero'];
    banners?: HeroBannerItem[];
};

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
 * Hero publik: Carousel Banner grafis lebar penuh (gaya PA Jakarta Selatan)
 * untuk beranda, dan header halaman berwibawa untuk subhalaman.
 */
export function Hero({
    mediaType = 'image',
    image,
    heading,
    subheading,
    ctaText,
    ctaLink,
    variant = 'page',
    ui,
    banners = [],
}: HeroProps) {
    const reduce = useReducedMotion();
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [, setVideoPaused] = useState(Boolean(reduce));
    const isHome = variant === 'home';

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

    const activeImage = activeBanner?.image_path?.trim()
        ? activeBanner.image_path
        : image;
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
        if (
            !hasBanners ||
            bannerCount <= 1 ||
            !isPlaying ||
            isHovered ||
            isFocused ||
            reduce
        ) {
            return;
        }

        const timer = setInterval(() => {
            nextSlide();
        }, 6500);

        return () => clearInterval(timer);
    }, [
        hasBanners,
        bannerCount,
        isPlaying,
        isHovered,
        isFocused,
        reduce,
        nextSlide,
    ]);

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

    const slideVariants: Variants = {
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

    return (
        <section
            aria-label="Hero"
            data-testid="hero-section"
            role={hasBanners && bannerCount > 1 ? 'region' : undefined}
            aria-roledescription={
                hasBanners && bannerCount > 1 ? 'carousel' : undefined
            }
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
                    ? 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] py-3 text-white focus-visible:outline-none sm:py-5'
                    : 'relative isolate overflow-hidden bg-[var(--brand-forest-ink)] text-white'
            }
        >
            {/* Lapisan ornamen latar belakang */}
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

            {isHome ? (
                /* HOMEPAGE: FULL-WIDTH POSTER BANNER CAROUSEL (PA JAKARTA SELATAN STYLE) */
                <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/40 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] md:rounded-3xl">
                        {/* Aspect Ratio Container for Banner Poster */}
                        <div
                            aria-live={isPlaying ? 'off' : 'polite'}
                            className="relative min-h-[300px] w-full overflow-hidden sm:min-h-[380px] md:min-h-[440px] lg:min-h-[480px]"
                            style={{ aspectRatio: '16 / 6.8' }}
                        >
                            <AnimatePresence
                                mode="wait"
                                initial={false}
                                custom={direction}
                            >
                                <m.div
                                    key={
                                        hasBanners
                                            ? (activeBanner?.id ?? currentSlide)
                                            : 'static-banner'
                                    }
                                    custom={direction}
                                    variants={slideVariants}
                                    initial="enter"
                                    animate="center"
                                    exit="exit"
                                    className="absolute inset-0 h-full w-full"
                                >
                                    {hasMedia && activeMediaType === 'video' ? (
                                        <video
                                            ref={videoRef}
                                            src={activeImage}
                                            muted
                                            playsInline
                                            autoPlay={!reduce}
                                            loop
                                            onPlay={() => setVideoPaused(false)}
                                            onPause={() => setVideoPaused(true)}
                                            className="h-full w-full object-cover object-center"
                                        />
                                    ) : hasMedia ? (
                                        <img
                                            src={activeImage}
                                            alt={currentTitle}
                                            loading="eager"
                                            className="h-full w-full object-cover object-center"
                                        />
                                    ) : (
                                        /* Fallback jika tidak ada gambar poster */
                                        <div className="flex h-full w-full flex-col justify-center bg-gradient-to-r from-[var(--brand-forest-ink)] via-[var(--brand-forest)] to-[var(--brand-forest-deep)] p-8 sm:p-12 md:p-16">
                                            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--color-accent-gold)]/40 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-[0.16em] text-[var(--color-accent-gold)] uppercase backdrop-blur-sm">
                                                <BadgeCheck className="size-4 shrink-0" />
                                                {currentEyebrow}
                                            </div>
                                            <h1 className="mt-4 max-w-3xl font-display text-2xl leading-tight font-semibold tracking-tight text-white sm:text-4xl md:text-5xl">
                                                <SplitHeading
                                                    text={currentTitle}
                                                />
                                            </h1>
                                            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base md:text-lg">
                                                {currentSubtitle}
                                            </p>
                                        </div>
                                    )}

                                    {/* Bottom-left "Lihat Lebih Lanjut" CTA Button (Floating Action) */}
                                    {currentCtaLink && (
                                        <div className="absolute bottom-4 left-4 z-20 sm:bottom-6 sm:left-6">
                                            <a
                                                href={currentCtaLink}
                                                data-testid="hero-primary-cta"
                                                target={
                                                    currentCtaLink.startsWith(
                                                        'http',
                                                    )
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel={
                                                    currentCtaLink.startsWith(
                                                        'http',
                                                    )
                                                        ? 'noopener noreferrer'
                                                        : undefined
                                                }
                                                className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-accent-orange)] px-5 py-2.5 text-xs font-bold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-[#d96614] hover:shadow-[0_10px_25px_-5px_rgba(230,115,36,0.6)] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:min-h-12 sm:px-6 sm:py-3 sm:text-sm"
                                            >
                                                {currentCtaText ||
                                                    'Lihat Lebih Lanjut'}
                                                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                                            </a>
                                        </div>
                                    )}
                                </m.div>
                            </AnimatePresence>

                            {/* Top-Left Dots Pagination (PA Jaksel Style) */}
                            {hasBanners && bannerCount > 1 && (
                                <div
                                    className="absolute top-4 left-4 z-20 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur-md sm:top-6 sm:left-6"
                                    aria-label="Indikator slide banner"
                                >
                                    {banners.map((item, idx) => {
                                        const isActive = idx === currentSlide;

                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => goToSlide(idx)}
                                                aria-label={`Buka slide ${idx + 1} dari ${bannerCount}: ${item.title}`}
                                                aria-current={
                                                    isActive ? 'true' : 'false'
                                                }
                                                className={cn(
                                                    'h-2.5 rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none',
                                                    isActive
                                                        ? 'w-7 bg-[var(--color-accent-gold)] shadow-[0_0_10px_rgba(212,160,23,0.8)]'
                                                        : 'w-2.5 bg-white/40 hover:bg-white/70',
                                                )}
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            {/* Top-Right Autoplay / Video Controls */}
                            <div className="absolute top-4 right-4 z-20 flex items-center gap-2 sm:top-6 sm:right-6">
                                {hasBanners && bannerCount > 1 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIsPlaying((prev) => !prev)
                                        }
                                        aria-pressed={!isPlaying}
                                        aria-label={
                                            isPlaying
                                                ? 'Jeda banner otomatis'
                                                : 'Putar banner otomatis'
                                        }
                                        className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/70 hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none sm:size-10"
                                    >
                                        {isPlaying ? (
                                            <Pause
                                                className="size-3.5"
                                                aria-hidden
                                            />
                                        ) : (
                                            <Play
                                                className="size-3.5"
                                                aria-hidden
                                            />
                                        )}
                                    </button>
                                )}
                            </div>

                            {/* Floating Left ('‹') & Right ('›') Chevrons (PA Jaksel Style) */}
                            {hasBanners && bannerCount > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={prevSlide}
                                        aria-label="Slide banner sebelumnya"
                                        className="absolute top-1/2 left-3 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white/90 shadow-md backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-black/70 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none active:scale-95 sm:left-5 sm:size-12"
                                    >
                                        <ChevronLeft
                                            className="size-6"
                                            aria-hidden
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={nextSlide}
                                        aria-label="Slide banner berikutnya"
                                        className="absolute top-1/2 right-3 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white/90 shadow-md backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-black/70 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none active:scale-95 sm:right-5 sm:size-12"
                                    >
                                        <ChevronRight
                                            className="size-6"
                                            aria-hidden
                                        />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                /* SUBPAGE: CLEAN DIGNIFIED PAGE HEADER */
                <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 md:py-11 lg:px-10">
                    <span
                        aria-hidden
                        className="rule-gold block h-px w-10 rounded-full"
                    />
                    <h1 className="mt-4 max-w-3xl font-display text-[clamp(1.5rem,3.5vw,2.25rem)] leading-[1.15] font-semibold tracking-[-0.01em] text-white sm:text-3xl md:text-4xl">
                        {currentTitle}
                    </h1>
                    {currentSubtitle && (
                        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70 md:text-base">
                            {currentSubtitle}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}
