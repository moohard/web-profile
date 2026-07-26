import { ArrowUpRight, PackageOpen } from 'lucide-react';
import { EmptyState } from '@/components/public/empty-state';
import { Reveal } from '@/components/public/reveal';
import { DynamicIcon } from '@/lib/lucide-icon';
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

/**
 * Inovasi & aplikasi dalam kartu ramping dengan aksen gold saat hover.
 */
export function Innovations({ innovations = [], className }: InnovationsProps) {
    if (!innovations || innovations.length === 0) {
        return (
            <EmptyState
                icon={PackageOpen}
                title="Belum ada data inovasi"
                description="Layanan digital dan aplikasi pendukung akan tampil di sini setelah ditambahkan."
            />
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
                                <DynamicIcon
                                    name={item.icon}
                                    className="size-6"
                                />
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
