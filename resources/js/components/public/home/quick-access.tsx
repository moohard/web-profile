import { ArrowUpRight, Check } from 'lucide-react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Reveal } from '@/components/public/reveal';
import { DynamicIcon } from '@/lib/lucide-icon';
import { cn } from '@/lib/utils';
import {
    getPrimaryQuickAccess,
    getSecondaryQuickAccess,
} from './quick-access-items';
import type { QuickAccessItem } from './quick-access-items';

export interface QuickAccessProps {
    items?: QuickAccessItem[];
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    className?: string;
}

function accentRing(accent: QuickAccessItem['accent']) {
    switch (accent) {
        case 'green':
            return 'from-[var(--brand-forest)] to-[var(--brand-forest-deep)]';
        case 'gold':
            return 'from-[var(--color-accent-gold)] to-[color-mix(in_oklab,var(--accent-gold)_65%,var(--accent-orange))]';
        case 'orange':
            return 'from-[var(--color-accent-orange)] to-[color-mix(in_oklab,var(--accent-orange)_70%,var(--accent-gold))]';
    }
}

function PrimaryCard({
    item,
    featured,
}: {
    item: QuickAccessItem;
    featured?: boolean;
}) {
    return (
        <a
            href={item.href}
            target={item.external ? '_blank' : undefined}
            rel={item.external ? 'noopener noreferrer' : undefined}
            data-testid={`quick-access-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            className={cn(
                'group relative flex h-full flex-col justify-between overflow-hidden rounded-[1.25rem] border border-black/5 bg-card p-6 shadow-[0_1px_2px_rgba(16,40,24,0.04),0_18px_40px_-32px_rgba(16,40,24,0.45)] transition-[transform,box-shadow,border-color] duration-500 hover:-translate-y-1.5 hover:border-[var(--color-accent-gold)]/40 hover:shadow-[0_28px_60px_-32px_rgba(16,40,24,0.35)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:border-white/10',
                featured && 'md:p-8',
            )}
        >
            <span
                aria-hidden
                className={cn(
                    'absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-gradient-to-r transition-transform duration-500 group-hover:scale-x-100',
                    accentRing(item.accent),
                )}
            />
            <span
                aria-hidden
                className="motif-geometric-gold pointer-events-none absolute -right-10 -bottom-12 size-40 opacity-0 transition-opacity duration-500 group-hover:opacity-[0.12]"
            />

            <div>
                {featured && (
                    <span className="mb-5 flex w-fit items-center gap-2 rounded-full border border-[var(--color-accent-gold)]/40 bg-[var(--color-accent-gold)]/12 px-3 py-1 text-[0.65rem] font-bold tracking-[0.16em] text-[color-mix(in_oklab,var(--accent-gold)_52%,var(--foreground))] uppercase">
                        Paling sering diakses
                    </span>
                )}
                <span
                    className={cn(
                        'mb-5 inline-flex items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm transition-transform duration-500 group-hover:rotate-[-6deg]',
                        featured ? 'size-14' : 'size-12',
                        accentRing(item.accent),
                    )}
                >
                    <DynamicIcon
                        name={item.icon}
                        className={featured ? 'size-7' : 'size-6'}
                    />
                </span>
                <h3
                    className={cn(
                        'font-display leading-snug font-semibold tracking-tight text-foreground transition-colors group-hover:text-[var(--brand-forest)]',
                        featured ? 'text-2xl' : 'text-xl',
                    )}
                >
                    {item.label}
                </h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                </p>

                {featured && (
                    <ul className="mt-7 space-y-2.5 border-t border-[var(--hairline)] pt-6">
                        {[
                            'Terhubung langsung ke SIPP',
                            'Tanpa biaya tambahan',
                            'Dapat diakses 24 jam',
                        ].map((point) => (
                            <li
                                key={point}
                                className="flex items-center gap-2.5 text-xs text-muted-foreground"
                            >
                                <Check
                                    className="size-3.5 shrink-0 text-[var(--color-accent-gold)]"
                                    aria-hidden
                                />
                                {point}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <span className="mt-6 inline-flex items-center gap-2 text-[0.8rem] font-semibold tracking-wide text-[var(--brand-forest)] dark:text-[var(--color-accent-gold)]">
                {item.cta}
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
        </a>
    );
}

function SecondaryLink({ item }: { item: QuickAccessItem }) {
    return (
        <a
            href={item.href}
            target={item.external ? '_blank' : undefined}
            rel={item.external ? 'noopener noreferrer' : undefined}
            data-testid={`quick-link-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            className="group flex items-center gap-3 rounded-full border border-[var(--hairline)] bg-card/70 py-2.5 pr-4 pl-2.5 transition-all duration-300 hover:border-[var(--brand-forest)]/35 hover:bg-card hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-forest)]/8 text-[var(--brand-forest)] transition-colors group-hover:bg-[var(--brand-forest)] group-hover:text-white dark:text-[var(--color-accent-gold)]">
                <DynamicIcon name={item.icon} className="size-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {item.label}
            </span>
            <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--brand-forest)]" />
        </a>
    );
}

/**
 * Akses cepat: bento layanan utama (kartu pertama lebih besar) + pil tautan sekunder.
 * Ditarik naik agar bertumpuk dengan hero (menghilangkan kesan blok bertumpuk kaku).
 */
export function QuickAccess({
    items = [],
    eyebrow = 'Layanan Publik',
    title = 'Mulai dari layanan yang paling sering dicari',
    subtitle = 'Empat kanal utama untuk pencari keadilan, ditambah tautan cepat ke layanan lainnya.',
    className,
}: QuickAccessProps) {
    const primary = getPrimaryQuickAccess(items);
    const secondary = getSecondaryQuickAccess(items);
    const [first, ...rest] = primary;

    if (items.length === 0) {
        return null;
    }

    return (
        <section
            className={cn(
                'relative z-20 -mt-14 pb-16 md:-mt-24 md:pb-24',
                className,
            )}
            aria-labelledby="quick-access-heading"
            data-testid="quick-access-section"
        >
            <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
                <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
                    {first && (
                        <Reveal
                            direction="left"
                            className="lg:col-span-1 lg:row-span-2"
                        >
                            <PrimaryCard item={first} featured />
                        </Reveal>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:gap-5">
                        {rest.map((item, index) => (
                            <Reveal
                                key={item.label}
                                delay={0.06 * (index + 1)}
                                className={cn(
                                    'h-full',
                                    index === rest.length - 1 &&
                                        rest.length % 2 === 1 &&
                                        'sm:col-span-2',
                                )}
                            >
                                <PrimaryCard item={item} />
                            </Reveal>
                        ))}
                    </div>
                </div>

                {secondary.length > 0 && (
                    <div className="mt-14 md:mt-20">
                        <SectionHeading
                            id="quick-access-heading"
                            title={title}
                            subtitle={subtitle}
                            eyebrow={eyebrow}
                            className="mb-8 md:mb-10"
                        />
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {secondary.map((item, index) => (
                                <Reveal
                                    key={item.label}
                                    delay={Math.min(0.04 * index, 0.3)}
                                >
                                    <SecondaryLink item={item} />
                                </Reveal>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}

export default QuickAccess;
