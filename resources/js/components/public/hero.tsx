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
    if (name === 'facebook') return <Facebook className="h-4 w-4 shrink-0" />;
    if (name === 'instagram') return <Instagram className="h-4 w-4 shrink-0" />;
    if (name === 'youtube') return <Youtube className="h-4 w-4 shrink-0" />;
    if (name === 'twitter' || name === 'x')
        return <Twitter className="h-4 w-4 shrink-0" />;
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
            className="relative min-h-[360px] overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white md:min-h-[440px]"
        >
            {/* Media latar belakang: Video atau Gambar jika ada URL yang valid */}
            {hasImage && mediaType === 'video' ? (
                <video
                    src={image}
                    muted
                    playsInline
                    autoPlay
                    loop
                    className="absolute inset-0 h-full w-full object-cover opacity-40 motion-reduce:animate-none"
                />
            ) : hasImage ? (
                <img
                    src={image}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-40"
                    loading="eager"
                />
            ) : null}

            {/* Overlay gradien untuk kontras teks yang optimal */}
            <div
                className="absolute inset-0 z-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-950/60"
                aria-hidden="true"
            />

            {/* Cahaya dekoratif ambient dengan dukungan motion-reduce */}
            <div
                className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-accent-gold/10 blur-3xl motion-reduce:animate-none"
                aria-hidden="true"
            />

            <div className="relative z-10 mx-auto max-w-6xl p-6 py-12 md:p-16 md:py-20">
                {/* Badge Berpredikat Informatif */}
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent-gold/40 bg-accent-gold/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-accent-gold backdrop-blur-xs">
                    <Award className="h-4 w-4 shrink-0" />
                    <span>Berpredikat Informatif</span>
                </div>

                {/* Judul Hero */}
                {heading && (
                    <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl lg:text-6xl">
                        {heading}
                    </h1>
                )}

                {/* Subjudul Hero */}
                {subheading && (
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 md:text-xl">
                        {subheading}
                    </p>
                )}

                {/* CTA Tunggal */}
                {ctaText && ctaLink && (
                    <div className="mt-8 flex flex-wrap items-center gap-4">
                        <a
                            href={ctaLink}
                            className="inline-flex items-center gap-2.5 rounded-lg bg-accent-gold px-6 py-3 text-sm font-bold text-slate-950 shadow-md transition-all hover:bg-accent-gold/90 hover:shadow-lg hover:shadow-accent-gold/20 focus:ring-2 focus:ring-accent-gold focus:ring-offset-2 focus:ring-offset-slate-950 focus:outline-none"
                        >
                            <span>{ctaText}</span>
                            <ArrowRight className="h-4 w-4 shrink-0" />
                        </a>
                    </div>
                )}

                {/* Tautan Media Sosial */}
                {socialLinks && Object.keys(socialLinks).length > 0 && (
                    <div className="mt-8 flex items-center gap-3 border-t border-slate-800/80 pt-6">
                        <span className="text-xs font-medium tracking-wider text-slate-400 uppercase">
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
                                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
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
