import { ArrowRight } from 'lucide-react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { MagicCard } from '@/components/ui/magic-card';
import { cn } from '@/lib/utils';
import {
    getPrimaryQuickAccess,
    getSecondaryQuickAccess,
    QUICK_ACCESS_ITEMS,
} from './quick-access-items';
import type { QuickAccessItem } from './quick-access-items';

export interface QuickAccessProps {
    items?: QuickAccessItem[];
    title?: string;
    subtitle?: string;
    className?: string;
}

function accentIconClass(accent: QuickAccessItem['accent']) {
    switch (accent) {
        case 'green':
            return 'bg-[var(--color-accent-green)]/15 text-[var(--color-accent-green)]';
        case 'gold':
            return 'bg-[var(--color-accent-gold)]/25 text-[var(--color-accent-gold-foreground)]';
        case 'orange':
            return 'bg-[var(--color-accent-orange)]/20 text-[var(--color-accent-orange-foreground)]';
    }
}

function ServiceLink({
    item,
    variant,
}: {
    item: QuickAccessItem;
    variant: 'primary' | 'secondary';
}) {
    const Icon = item.IconComponent;
    const isExternal = item.external;

    return (
        <a
            href={item.href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="group block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <MagicCard
                className={cn(
                    'h-full transition-colors duration-300',
                    variant === 'primary' ? 'p-6' : 'p-4',
                )}
                gradientColor={
                    item.accent === 'gold'
                        ? 'oklch(0.82 0.12 82 / 0.2)'
                        : item.accent === 'orange'
                          ? 'oklch(0.72 0.15 50 / 0.2)'
                          : 'oklch(0.38 0.12 142 / 0.18)'
                }
            >
                <div
                    className={cn(
                        'mb-3 flex items-center justify-center rounded-lg',
                        variant === 'primary' ? 'size-14' : 'size-11',
                        accentIconClass(item.accent),
                    )}
                >
                    <Icon
                        className={cn(
                            variant === 'primary' ? 'size-7' : 'size-5',
                        )}
                        aria-hidden
                    />
                </div>
                <h3
                    className={cn(
                        'font-bold tracking-tight text-foreground group-hover:text-primary',
                        variant === 'primary' ? 'text-lg' : 'text-sm',
                    )}
                >
                    {item.label}
                </h3>
                <p
                    className={cn(
                        'mt-1.5 text-muted-foreground',
                        variant === 'primary'
                            ? 'text-sm leading-relaxed'
                            : 'line-clamp-2 text-xs',
                    )}
                >
                    {item.description}
                </p>
                <span
                    className={cn(
                        'mt-4 inline-flex items-center gap-1.5 font-semibold text-primary',
                        variant === 'primary' ? 'text-sm' : 'text-xs',
                    )}
                >
                    {item.cta}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
            </MagicCard>
        </a>
    );
}

/**
 * Akses cepat hybrid: 4 layanan utama besar + grid layanan sekunder.
 */
export function QuickAccess({
    items = QUICK_ACCESS_ITEMS,
    title = 'Akses Cepat Layanan',
    subtitle = 'Layanan prioritas dan tautan penting Pengadilan Agama Penajam.',
    className,
}: QuickAccessProps) {
    const primary = getPrimaryQuickAccess(items);
    const secondary = getSecondaryQuickAccess(items);

    return (
        <section
            className={cn('py-12 md:py-16', className)}
            aria-labelledby="quick-access-heading"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    id="quick-access-heading"
                    title={title}
                    subtitle={subtitle}
                    align="center"
                    eyebrow="Layanan Publik"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {primary.map((item) => (
                        <ServiceLink
                            key={item.label}
                            item={item}
                            variant="primary"
                        />
                    ))}
                </div>

                {secondary.length > 0 && (
                    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                        {secondary.map((item) => (
                            <ServiceLink
                                key={item.label}
                                item={item}
                                variant="secondary"
                            />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

export default QuickAccess;
