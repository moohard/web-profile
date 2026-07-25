import { cn } from '@/lib/utils';

export type SectionHeadingProps = {
    id?: string;
    title: string;
    subtitle?: string;
    align?: 'left' | 'center';
    className?: string;
    eyebrow?: string;
};

/**
 * Judul section homepage yang konsisten (h2 + subtitle opsional).
 */
export function SectionHeading({
    id,
    title,
    subtitle,
    align = 'left',
    className,
    eyebrow,
}: SectionHeadingProps) {
    return (
        <div
            className={cn(
                'mb-8 space-y-2 md:mb-10',
                align === 'center' && 'mx-auto max-w-2xl text-center',
                className,
            )}
        >
            {eyebrow && (
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                    {eyebrow}
                </p>
            )}
            <h2
                id={id}
                className="text-2xl font-bold tracking-tight text-foreground md:text-3xl"
            >
                {title}
            </h2>
            {subtitle && (
                <p className="text-sm text-muted-foreground md:text-base">
                    {subtitle}
                </p>
            )}
        </div>
    );
}
