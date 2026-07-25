import { ArrowUpRight, Radio } from 'lucide-react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Badge } from '@/components/ui/badge';
import { MagicCard } from '@/components/ui/magic-card';
import { cn } from '@/lib/utils';

export type LiveInfoItem = {
    title: string;
    description: string;
    url: string;
    badge?: string;
    accent?: 'green' | 'gold' | 'orange';
};

export type LiveInfoCardsProps = {
    items?: LiveInfoItem[];
    className?: string;
};

/**
 * Kartu info live (SIPP / jadwal) — link eksternal, bukan API real-time.
 */
export function LiveInfoCards({ items = [], className }: LiveInfoCardsProps) {
    if (items.length === 0) {
        return null;
    }

    return (
        <section
            className={cn('py-12 md:py-16', className)}
            aria-labelledby="live-info-heading"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    id="live-info-heading"
                    title="Informasi Layanan Live"
                    subtitle="Akses data perkara dan jadwal sidang secara daring untuk transparansi publik."
                    align="center"
                    eyebrow="Transparansi"
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {items.map((item) => (
                        <a
                            key={item.title}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            <MagicCard className="h-full p-6">
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <span className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <Radio className="size-5" aria-hidden />
                                    </span>
                                    {item.badge && (
                                        <Badge className="bg-[var(--color-accent-orange)] text-[var(--color-accent-orange-foreground)] hover:bg-[var(--color-accent-orange)]/90">
                                            {item.badge}
                                        </Badge>
                                    )}
                                </div>
                                <h3 className="text-lg font-bold group-hover:text-primary">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {item.description}
                                </p>
                                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                                    Buka
                                    <ArrowUpRight className="size-4" />
                                </span>
                            </MagicCard>
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}
