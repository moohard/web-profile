import { cn } from '@/lib/utils';

/** Pita sub-label emas di bawah setiap menu utama. */
export function NavCaption({
    caption,
    active,
}: {
    caption?: string | null;
    active?: boolean;
}) {
    return (
        <span
            aria-hidden={!caption}
            className={cn(
                'block truncate px-3.5 py-[3px] text-center text-[0.62rem] font-semibold tracking-[0.04em] transition-colors duration-300 xl:px-4',
                active
                    ? 'bg-[color-mix(in_oklab,var(--accent-gold)_78%,var(--accent-orange))] text-[var(--color-accent-gold-foreground)]'
                    : 'bg-[var(--color-accent-gold)] text-[var(--color-accent-gold-foreground)] group-hover/nav:bg-[color-mix(in_oklab,var(--accent-gold)_80%,var(--accent-orange))]',
            )}
        >
            {caption || '\u00A0'}
        </span>
    );
}
