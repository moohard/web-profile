import { cn } from '@/lib/utils';

export type SectionHeadingProps = {
    id?: string;
    title: string;
    subtitle?: string;
    align?: 'left' | 'center';
    className?: string;
    eyebrow?: string;
    tone?: 'dark' | 'light';
};

/**
 * Judul section: eyebrow bergaris gold + judul display serif + subtitle.
 */
export function SectionHeading({
    id,
    title,
    subtitle,
    align = 'left',
    className,
    eyebrow,
    tone = 'dark',
}: SectionHeadingProps) {
    const isLight = tone === 'light';

    return (
        <div
            className={cn(
                'mb-10 md:mb-14',
                align === 'center' && 'mx-auto max-w-3xl text-center',
                className,
            )}
        >
            {eyebrow && (
                <p
                    className={cn(
                        'flex items-center gap-3 text-[0.7rem] font-bold tracking-[0.22em] uppercase',
                        isLight
                            ? 'text-[var(--color-accent-gold)]'
                            : 'text-[color-mix(in_oklab,var(--accent-gold)_55%,var(--foreground))]',
                        align === 'center' && 'justify-center',
                    )}
                >
                    <span
                        aria-hidden
                        className="rule-gold h-px w-8 shrink-0 rounded-full"
                    />
                    {eyebrow}
                </p>
            )}
            <h2
                id={id}
                className={cn(
                    'mt-4 font-display text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.01em] text-balance md:text-[2.5rem]',
                    isLight ? 'text-white' : 'text-foreground',
                )}
            >
                {title}
            </h2>
            {subtitle && (
                <p
                    className={cn(
                        'mt-3 max-w-2xl text-sm leading-relaxed md:text-base',
                        align === 'center' && 'mx-auto',
                        isLight ? 'text-white/70' : 'text-muted-foreground',
                    )}
                >
                    {subtitle}
                </p>
            )}
        </div>
    );
}
