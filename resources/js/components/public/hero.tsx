import {
    ArrowRight,
    Award,
    Facebook,
    Globe,
    Instagram,
    Twitter,
    Youtube,
} from 'lucide-react';

export type HeroProps = {
    enabled?: boolean;
    mediaType?: 'image' | 'video';
    image?: string;
    heading?: string;
    subheading?: string;
    ctaText?: string;
    ctaLink?: string;
    socialLinks?: Record<string, string>;
};

/**
 * Mendapatkan ikon sosial berdasarkan nama kunci.
 */
function getSocialIcon(key: string) {
    const name = key.toLowerCase();

    if (name === 'facebook') {
        return <Facebook className="h-4 w-4 shrink-0" />;
    }

    if (name === 'instagram') {
        return <Instagram className="h-4 w-4 shrink-0" />;
    }

    if (name === 'youtube') {
        return <Youtube className="h-4 w-4 shrink-0" />;
    }

    if (name === 'twitter' || name === 'x') {
        return <Twitter className="h-4 w-4 shrink-0" />;
    }

    return <Globe className="h-4 w-4 shrink-0" />;
}

/**
 * Region hero publik dengan media (gambar/video/gradient), badge informatif, CTA, dan link sosial.
 */
export function Hero({
    mediaType = 'image',
    image,
    heading,
    subheading,
    ctaText,
    ctaLink,
    socialLinks,
}: HeroProps) {
    const hasImage = Boolean(image && image.trim() !== '');

    return (
        <section
            aria-label="Hero"
            className="relative min-h-[380px] overflow-hidden bg-gradient-to-br from-primary via-[oklch(0.28_0.08_142)] to-[oklch(0.22_0.05_145)] text-primary-foreground md:min-h-[460px]"
        >
            {hasImage && mediaType === 'video' ? (
                <video
                    src={image}
                    muted
                    playsInline
                    autoPlay
                    loop
                    className="absolute inset-0 h-full w-full object-cover opacity-35 motion-reduce:animate-none"
                />
            ) : hasImage ? (
                <img
                    src={image}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                    loading="eager"
                />
            ) : null}

            <div
                className="absolute inset-0 z-0 bg-gradient-to-r from-primary/95 via-primary/80 to-[oklch(0.25_0.06_142)]/70"
                aria-hidden="true"
            />

            <div
                className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[var(--color-accent-gold)]/15 blur-3xl motion-reduce:hidden"
                aria-hidden="true"
            />
            <div
                className="pointer-events-none absolute -right-16 -bottom-20 h-80 w-80 rounded-full bg-[var(--color-accent-orange)]/10 blur-3xl motion-reduce:hidden"
                aria-hidden="true"
            />

            <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--color-accent-gold)]/50 bg-[var(--color-accent-gold)]/20 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[var(--color-accent-gold)] backdrop-blur-xs">
                    <Award className="h-4 w-4 shrink-0" />
                    <span>Berpredikat Informatif</span>
                </div>

                {heading && (
                    <h1 className="max-w-4xl text-3xl font-extrabold tracking-tight text-white md:text-5xl lg:text-6xl">
                        {heading}
                    </h1>
                )}

                {subheading && (
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/90 md:text-xl">
                        {subheading}
                    </p>
                )}

                {ctaText && ctaLink && (
                    <div className="mt-8 flex flex-wrap items-center gap-4">
                        <a
                            href={ctaLink}
                            className="inline-flex min-h-12 items-center gap-2.5 rounded-lg bg-[var(--color-accent-gold)] px-6 py-3 text-sm font-bold text-[var(--color-accent-gold-foreground)] shadow-md transition-all duration-200 hover:bg-[var(--color-accent-gold)]/90 hover:shadow-lg focus:ring-2 focus:ring-[var(--color-accent-gold)] focus:ring-offset-2 focus:ring-offset-primary focus:outline-none"
                        >
                            <span>{ctaText}</span>
                            <ArrowRight className="h-4 w-4 shrink-0" />
                        </a>
                    </div>
                )}

                {socialLinks && Object.keys(socialLinks).length > 0 && (
                    <div className="mt-8 flex items-center gap-3 border-t border-white/15 pt-6">
                        <span className="text-xs font-medium tracking-wider text-white/70 uppercase">
                            Media Sosial:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                            {Object.entries(socialLinks).map(([name, url]) => (
                                <a
                                    key={name}
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={name}
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-white transition-colors hover:bg-white/20"
                                >
                                    {getSocialIcon(name)}
                                    <span className="capitalize">{name}</span>
                                </a>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
