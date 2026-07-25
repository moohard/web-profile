import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import { Reveal } from '@/components/public/reveal';
import { cn } from '@/lib/utils';

export type InnovationItem = {
    id: number | string;
    title: string;
    icon: string;
    link?: string | null;
};

export interface InnovationsProps {
    innovations?: InnovationItem[];
    className?: string;
}

function getIconComponent(iconName: string): LucideIcon {
    if (!iconName) {
        return Sparkles;
    }

    const exact = (LucideIcons as Record<string, unknown>)[iconName];

    if (
        typeof exact === 'function' ||
        (typeof exact === 'object' && exact !== null)
    ) {
        return exact as LucideIcon;
    }

    const pascal = iconName
        .replace(/[-_]([a-z])/g, (_, char) => char.toUpperCase())
        .replace(/^[a-z]/, (char) => char.toUpperCase());

    const pascalMatch = (LucideIcons as Record<string, unknown>)[pascal];

    if (
        typeof pascalMatch === 'function' ||
        (typeof pascalMatch === 'object' && pascalMatch !== null)
    ) {
        return pascalMatch as LucideIcon;
    }

    return Sparkles;
}

/**
 * Inovasi & aplikasi dalam kartu ramping dengan aksen gold saat hover.
 */
export function Innovations({ innovations = [], className }: InnovationsProps) {
    if (!innovations || innovations.length === 0) {
        return (
            <p className="py-10 text-center text-sm text-muted-foreground">
                Belum ada data inovasi.
            </p>
        );
    }

    return (
        <div
            className={cn(
                'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
                className,
            )}
            data-testid="innovations-grid"
        >
            {innovations.map((item, index) => {
                const IconComp = getIconComponent(item.icon);
                const isExternal = item.link?.startsWith('http');
                const Wrapper = item.link ? 'a' : 'div';

                return (
                    <Reveal key={item.id} delay={Math.min(0.06 * index, 0.32)}>
                        <Wrapper
                            {...(item.link
                                ? {
                                      href: item.link,
                                      target: isExternal ? '_blank' : undefined,
                                      rel: isExternal
                                          ? 'noopener noreferrer'
                                          : undefined,
                                  }
                                : {})}
                            data-testid={`innovation-${index}`}
                            className="group relative flex h-full items-start gap-4 overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-card p-6 transition-all duration-500 hover:-translate-y-1 hover:border-[var(--color-accent-gold)]/45 hover:shadow-[0_24px_50px_-34px_rgba(16,40,24,0.4)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-forest)]/8 text-[var(--brand-forest)] transition-colors duration-500 group-hover:bg-[var(--brand-forest)] group-hover:text-[var(--color-accent-gold)] dark:text-[var(--color-accent-gold)]">
                                <IconComp className="size-6" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block font-display text-lg leading-snug font-semibold text-foreground">
                                    {item.title}
                                </span>
                                {item.link && (
                                    <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-forest)] dark:text-[var(--color-accent-gold)]">
                                        Buka inovasi
                                        <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                    </span>
                                )}
                            </span>
                        </Wrapper>
                    </Reveal>
                );
            })}
        </div>
    );
}
