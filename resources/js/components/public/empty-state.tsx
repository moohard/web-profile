import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type EmptyStateProps = {
    icon?: LucideIcon;
    title: string;
    description?: string;
    tone?: 'light' | 'dark';
    className?: string;
};

/**
 * Empty state seragam (kartu dashed + ikon) untuk semua section homepage
 * yang datanya bisa kosong — sebelumnya tiap komponen punya gaya sendiri.
 */
export function EmptyState({
    icon: Icon,
    title,
    description,
    tone = 'light',
    className,
}: EmptyStateProps) {
    const isDark = tone === 'dark';

    return (
        <div
            data-testid="empty-state"
            className={cn(
                'rounded-2xl border border-dashed px-6 py-16 text-center',
                isDark ? 'border-white/15' : 'border-[var(--hairline)]',
                className,
            )}
        >
            {Icon && (
                <Icon
                    className={cn(
                        'mx-auto size-8',
                        isDark ? 'text-white/50' : 'text-muted-foreground',
                    )}
                    aria-hidden
                />
            )}
            <h3
                className={cn(
                    'font-display text-xl font-semibold',
                    Icon && 'mt-4',
                    isDark && 'text-white',
                )}
            >
                {title}
            </h3>
            {description && (
                <p
                    className={cn(
                        'mt-2 text-sm',
                        isDark ? 'text-white/60' : 'text-muted-foreground',
                    )}
                >
                    {description}
                </p>
            )}
        </div>
    );
}

export default EmptyState;
