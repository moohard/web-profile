import { ArrowRight, Scale } from 'lucide-react';
import type { PublicUiStrings } from '@/types/public-ui-strings';
import { cn } from '@/lib/utils';

export type CtaBannerProps = {
    ui?: PublicUiStrings['cta'];
    title?: string;
    description?: string;
    href?: string;
    ctaLabel?: string;
    className?: string;
};

/**
 * Pita CTA Direktori Putusan: latar hijau pekat, motif, aksen gold.
 */
export function CtaBanner({
    ui,
    title,
    description,
    href = 'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html',
    ctaLabel,
    className,
}: CtaBannerProps) {
    const resolvedTitle = title?.trim() || ui?.title || '';
    const resolvedDescription = description?.trim() || ui?.description || '';
    const resolvedCta = ctaLabel?.trim() || ui?.cta_label || '';

    if (!resolvedTitle && !resolvedDescription) {
        return null;
    }

    return (
        <section
            className={cn(
                'relative isolate overflow-hidden bg-[var(--brand-forest)] py-14 text-white md:py-20',
                className,
            )}
            data-testid="cta-banner"
        >
            <div
                aria-hidden
                className="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute -top-24 right-10 -z-10 size-80 rounded-full bg-[var(--color-accent-gold)]/15 blur-[90px]"
            />
            <div className="mx-auto flex w-full max-w-7xl flex-col items-start gap-8 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
                <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-2.5 text-[0.7rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                        <Scale className="size-4" aria-hidden />
                        {ui?.eyebrow ?? 'Keterbukaan Putusan'}
                    </span>
                    <h2 className="mt-4 font-display text-2xl leading-[1.15] font-semibold text-balance md:text-4xl">
                        {resolvedTitle}
                    </h2>
                    <p className="mt-4 text-sm leading-relaxed text-white/72 md:text-base">
                        {resolvedDescription}
                    </p>
                </div>
                {resolvedCta && (
                    <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="cta-banner-link"
                        className="group inline-flex min-h-13 shrink-0 items-center gap-3 rounded-full bg-[var(--color-accent-gold)] px-7 text-sm font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:bg-[color-mix(in_oklab,var(--accent-gold)_82%,var(--accent-orange))] hover:shadow-[0_18px_36px_-18px_rgba(200,145,47,0.85)] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                    >
                        {resolvedCta}
                        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </a>
                )}
            </div>
        </section>
    );
}
