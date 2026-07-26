import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type PageHeaderProps = {
    eyebrow?: ReactNode;
    title: string;
    subtitle?: ReactNode;
    size?: 'default' | 'compact';
    className?: string;
    titleClassName?: string;
    children?: ReactNode;
};

/**
 * Header halaman dalam (arsip, detail, pencarian, peta situs, halaman statis):
 * eyebrow/garis gold + judul display + subtitle opsional — satu sumber
 * kebenaran agar konsisten lintas halaman (sebelumnya ditulis ulang per file).
 */
export function PageHeader({
    eyebrow,
    title,
    subtitle,
    size = 'default',
    className,
    titleClassName,
    children,
}: PageHeaderProps) {
    return (
        <header className={className} data-testid="page-header">
            {eyebrow ? (
                <p className="flex flex-wrap items-center gap-3 text-[0.7rem] font-bold tracking-[0.22em] text-[color-mix(in_oklab,var(--accent-gold)_78%,var(--foreground))] uppercase">
                    <span
                        aria-hidden
                        className="rule-gold h-px w-8 shrink-0 rounded-full"
                    />
                    {eyebrow}
                </p>
            ) : (
                <span
                    aria-hidden
                    className="rule-gold block h-px w-12 rounded-full"
                />
            )}
            <h1
                className={cn(
                    'font-display font-semibold tracking-[-0.02em] text-balance',
                    eyebrow ? 'mt-4' : 'mt-5',
                    size === 'compact'
                        ? 'text-3xl leading-[1.08] sm:text-5xl'
                        : 'text-4xl leading-[1.05] sm:text-5xl',
                    titleClassName,
                )}
            >
                {title}
            </h1>
            {subtitle && (
                <p className="mt-3 text-sm text-muted-foreground">
                    {subtitle}
                </p>
            )}
            {children}
        </header>
    );
}

export default PageHeader;
