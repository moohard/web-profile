import { BentoCard, BentoGrid } from '@/components/ui/bento-grid';
import { cn } from '@/lib/utils';
import { QUICK_ACCESS_ITEMS } from './quick-access-items';
import type { QuickAccessItem } from './quick-access-items';

export interface QuickAccessProps {
    items?: QuickAccessItem[];
    title?: string;
    subtitle?: string;
    className?: string;
}

function getAccentBackground(accent: 'green' | 'gold' | 'orange') {
    switch (accent) {
        case 'green':
            return (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[var(--color-accent-green)]/15 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-100" />
            );
        case 'gold':
            return (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[var(--color-accent-gold)]/20 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-100" />
            );
        case 'orange':
            return (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[var(--color-accent-orange)]/20 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-100" />
            );
    }
}

function getAccentBorderClass(accent: 'green' | 'gold' | 'orange') {
    switch (accent) {
        case 'green':
            return 'hover:border-[var(--color-accent-green)]/40';
        case 'gold':
            return 'hover:border-[var(--color-accent-gold)]/50';
        case 'orange':
            return 'hover:border-[var(--color-accent-orange)]/50';
    }
}

export function QuickAccess({
    items = QUICK_ACCESS_ITEMS,
    title = 'Akses Cepat Layanan',
    subtitle = 'Akses langsung berbagai layanan publik dan informasi perkara Pengadilan Agama Penajam secara cepat dan transparan.',
    className,
}: QuickAccessProps) {
    return (
        <section className={cn('py-12 md:py-16', className)}>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                {(title || subtitle) && (
                    <div className="mb-8 text-center md:mb-12">
                        {title && (
                            <h2 className="text-2xl font-bold tracking-tight text-neutral-900 md:text-3xl dark:text-neutral-100">
                                {title}
                            </h2>
                        )}
                        {subtitle && (
                            <p className="mx-auto mt-2 max-w-2xl text-sm text-neutral-600 md:text-base dark:text-neutral-400">
                                {subtitle}
                            </p>
                        )}
                    </div>
                )}

                <BentoGrid className="auto-rows-[18rem]">
                    {items.map((item) => (
                        <BentoCard
                            key={item.label}
                            name={item.label}
                            description={item.description}
                            href={item.href}
                            cta={item.cta}
                            Icon={item.IconComponent}
                            external={item.external}
                            background={getAccentBackground(item.accent)}
                            className={cn(
                                'transition-colors duration-300',
                                getAccentBorderClass(item.accent),
                                item.className,
                            )}
                        />
                    ))}
                </BentoGrid>
            </div>
        </section>
    );
}

export default QuickAccess;
