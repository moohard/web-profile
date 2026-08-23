import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type SectionTone = 'paper' | 'white' | 'forest' | 'transparent';
export type SectionSpace = 'sm' | 'md' | 'lg';

export type SectionProps = {
    children: ReactNode;
    tone?: SectionTone;
    space?: SectionSpace;
    id?: string;
    labelledBy?: string;
    motif?: boolean;
    className?: string;
    innerClassName?: string;
};

const TONES: Record<SectionTone, string> = {
    paper: 'bg-[var(--paper)] text-foreground border-y border-[var(--hairline)]',
    white: 'bg-background text-foreground',
    forest: 'bg-[var(--brand-forest-deep)] text-white border-y border-[var(--brand-forest-ink)]',
    transparent: '',
};

const SPACES: Record<SectionSpace, string> = {
    sm: 'py-10 md:py-14',
    md: 'py-16 md:py-24',
    lg: 'py-20 md:py-32',
};

/**
 * Bungkus section homepage dengan ritme spasi & nada latar yang bervariasi.
 */
export function Section({
    children,
    tone = 'paper',
    space = 'md',
    id,
    labelledBy,
    motif = false,
    className,
    innerClassName,
}: SectionProps) {
    return (
        <section
            id={id}
            aria-labelledby={labelledBy}
            className={cn(
                'relative isolate overflow-hidden',
                TONES[tone],
                SPACES[space],
                className,
            )}
        >
            {motif && (
                <div
                    aria-hidden
                    className={cn(
                        'pointer-events-none absolute inset-0 -z-10',
                        tone === 'forest'
                            ? 'motif-geometric opacity-[0.05]'
                            : 'motif-geometric-gold opacity-[0.06]',
                    )}
                />
            )}
            <div
                className={cn(
                    'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10',
                    innerClassName,
                )}
            >
                {children}
            </div>
        </section>
    );
}

export default Section;
