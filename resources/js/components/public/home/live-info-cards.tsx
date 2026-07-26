import { ArrowUpRight, Radio } from 'lucide-react';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Reveal } from '@/components/public/reveal';

export type LiveInfoItem = {
    title: string;
    description: string;
    url: string;
    badge?: string;
    accent?: 'green' | 'gold' | 'orange';
};

export type LiveInfoCardsProps = {
    items?: LiveInfoItem[];
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    className?: string;
};

/**
 * Kartu info live (SIPP / jadwal sidang) — tautan resmi ke sistem Mahkamah Agung.
 */
export function LiveInfoCards({
    items = [],
    eyebrow = 'Transparansi',
    title = 'Pantau perkara & jadwal sidang secara terbuka',
    subtitle = 'Transparansi proses peradilan melalui sistem informasi resmi Mahkamah Agung RI.',
    className,
}: LiveInfoCardsProps) {
    if (items.length === 0) {
        return null;
    }

    return (
        <Section
            tone="white"
            space="md"
            labelledBy="live-info-heading"
            className={className}
        >
            <SectionHeading
                id="live-info-heading"
                title={title}
                subtitle={subtitle}
                eyebrow={eyebrow}
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
                {items.map((item, index) => (
                    <Reveal
                        key={item.title}
                        delay={0.08 * index}
                        direction="scale"
                    >
                        <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`live-info-${index}`}
                            className="group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-7 transition-all duration-500 hover:-translate-y-1 hover:border-[var(--brand-forest)]/30 hover:shadow-[0_26px_54px_-34px_rgba(16,40,24,0.4)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:p-8"
                        >
                            <span
                                aria-hidden
                                className="motif-geometric-gold pointer-events-none absolute -top-8 -right-8 size-40 opacity-[0.08] transition-transform duration-700 group-hover:rotate-12"
                            />
                            <div className="relative flex items-start justify-between gap-4">
                                <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--brand-forest)] text-white">
                                    <Radio className="size-5" aria-hidden />
                                </span>
                                {item.badge && (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-orange)]/15 px-3 py-1 text-[0.68rem] font-bold tracking-[0.14em] text-[var(--color-accent-orange-foreground)] uppercase">
                                        <span className="size-1.5 animate-pulse rounded-full bg-[var(--color-accent-orange)]" />
                                        {item.badge}
                                    </span>
                                )}
                            </div>
                            <h3 className="relative mt-6 font-display text-xl leading-snug font-semibold text-foreground transition-colors group-hover:text-[var(--brand-forest)] md:text-2xl">
                                {item.title}
                            </h3>
                            <p className="relative mt-2.5 text-sm leading-relaxed text-muted-foreground">
                                {item.description}
                            </p>
                            <span className="relative mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-forest)] dark:text-[var(--color-accent-gold)]">
                                Buka layanan
                                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </span>
                        </a>
                    </Reveal>
                ))}
            </div>
        </Section>
    );
}
