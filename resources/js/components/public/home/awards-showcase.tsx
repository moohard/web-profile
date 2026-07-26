import { ArrowUpRight, Trophy } from 'lucide-react';
import { EmptyState } from '@/components/public/empty-state';
import { Reveal } from '@/components/public/reveal';
import { cn } from '@/lib/utils';

export type AwardItem = {
    id: number | string;
    title: string;
    description?: string | null;
    image_path?: string | null;
    year?: number | null;
    link?: string | null;
};

export interface AwardsShowcaseProps {
    awards?: AwardItem[];
    className?: string;
}

/**
 * Penghargaan sebagai kartu bergambar dengan overlay gelap dan tahun gold.
 */
export function AwardsShowcase({
    awards = [],
    className,
}: AwardsShowcaseProps) {
    if (!awards || awards.length === 0) {
        return (
            <EmptyState
                icon={Trophy}
                tone="dark"
                title="Belum ada data penghargaan"
                description="Predikat dan penghargaan yang diterima akan tampil di sini."
            />
        );
    }

    return (
        <div
            className={cn(
                'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5',
                className,
            )}
            data-testid="awards-grid"
        >
            {awards.map((award, index) => {
                const isExternal = award.link?.startsWith('http');
                const Wrapper = award.link ? 'a' : 'div';

                return (
                    <Reveal
                        key={award.id}
                        delay={Math.min(0.07 * index, 0.35)}
                        direction="scale"
                    >
                        <Wrapper
                            {...(award.link
                                ? {
                                      href: award.link,
                                      target: isExternal ? '_blank' : undefined,
                                      rel: isExternal
                                          ? 'noopener noreferrer'
                                          : undefined,
                                  }
                                : {})}
                            data-testid={`award-${index}`}
                            className="group relative flex h-full flex-col justify-end overflow-hidden rounded-[1.25rem] border border-white/10 bg-white/[0.05] transition-all duration-500 hover:-translate-y-1 hover:border-[var(--color-accent-gold)]/45 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
                        >
                            {award.image_path ? (
                                <img
                                    src={award.image_path}
                                    alt={award.title}
                                    className="mask-fade-bottom absolute inset-0 size-full object-cover opacity-45 transition-all duration-700 group-hover:scale-105 group-hover:opacity-60"
                                />
                            ) : (
                                <span
                                    aria-hidden
                                    className="motif-geometric absolute inset-0 opacity-[0.08]"
                                />
                            )}

                            <div className="relative min-h-[13rem] p-6">
                                <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--color-accent-gold)]/18 text-[var(--color-accent-gold)]">
                                    <Trophy className="size-5" aria-hidden />
                                </span>
                                <div className="mt-9">
                                    {award.year && (
                                        <span className="font-display text-sm font-semibold text-[var(--color-accent-gold)] tabular-nums">
                                            {award.year}
                                        </span>
                                    )}
                                    <h3 className="mt-1 font-display text-xl leading-snug font-semibold text-white">
                                        {award.title}
                                    </h3>
                                    {award.description && (
                                        <p className="mt-2 line-clamp-2 text-sm text-white/65">
                                            {award.description}
                                        </p>
                                    )}
                                    {award.link && (
                                        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent-gold)]">
                                            Lihat detail
                                            <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </span>
                                    )}
                                </div>
                            </div>
                        </Wrapper>
                    </Reveal>
                );
            })}
        </div>
    );
}
