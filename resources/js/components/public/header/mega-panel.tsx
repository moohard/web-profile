import { ArrowUpRight, ExternalLink } from 'lucide-react';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { isExternal, pathOf, slug } from './utils';

export function MegaPanel({
    item,
    currentPath,
    onNavigate,
}: {
    item: PublicMenuItem;
    currentPath: string;
    onNavigate: () => void;
}) {
    const children = item.children ?? [];

    return (
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:px-10">
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[1.25rem] bg-[var(--brand-forest-ink)] p-7 text-white">
                <span
                    aria-hidden
                    className="motif-geometric pointer-events-none absolute inset-0 opacity-[0.08]"
                />
                <span
                    aria-hidden
                    className="rule-gold absolute inset-x-7 top-0 h-px"
                />
                <div className="relative">
                    <p className="text-[0.65rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                        {children.length} kanal informasi
                    </p>
                    <h3 className="mt-3 font-display text-2xl leading-tight font-semibold">
                        {item.label}
                    </h3>
                    <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
                        Informasi resmi Pengadilan Agama Penajam yang terbuka
                        untuk masyarakat pencari keadilan.
                    </p>
                </div>
                {item.url && (
                    <a
                        href={item.url}
                        onClick={onNavigate}
                        className="relative mt-8 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]"
                    >
                        Buka halaman utama
                        <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                )}
            </div>

            <ul className="grid gap-1.5 sm:grid-cols-2">
                {children.map((child) => {
                    const active = pathOf(child.url) === currentPath;

                    return (
                        <li key={child.label}>
                            <a
                                href={child.url ?? '#'}
                                target={
                                    isExternal(child.url) ? '_blank' : undefined
                                }
                                rel={
                                    isExternal(child.url)
                                        ? 'noopener noreferrer'
                                        : undefined
                                }
                                onClick={onNavigate}
                                aria-current={active ? 'page' : undefined}
                                data-testid={`mega-link-${slug(child.label)}`}
                                className={cn(
                                    'group flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors hover:bg-[var(--brand-forest)]/8',
                                    active &&
                                        'bg-[var(--brand-forest)]/10 font-semibold text-[var(--brand-forest)] ring-1 ring-[var(--color-accent-gold)]/45',
                                )}
                            >
                                <span
                                    aria-hidden
                                    className="size-1.5 shrink-0 rotate-45 bg-[var(--color-accent-gold)] transition-transform duration-300 group-hover:rotate-[135deg]"
                                />
                                <span className="min-w-0 flex-1">
                                    {child.label}
                                </span>
                                {active && (
                                    <span className="shrink-0 rounded-full bg-[var(--color-accent-gold)] px-2 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] text-[var(--color-accent-gold-foreground)] uppercase">
                                        Dibuka
                                    </span>
                                )}
                                {isExternal(child.url) && (
                                    <ExternalLink
                                        className="size-3.5 shrink-0 opacity-40"
                                        aria-hidden
                                    />
                                )}
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
