import { ArrowUpRight, CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AgendaItem = {
    id: number | string;
    title: string;
    url: string;
    published_at?: string | null;
    place?: string | null;
};

export type AgendaSectionProps = {
    items?: AgendaItem[];
    className?: string;
};

function parts(dateString?: string | null) {
    if (!dateString) {
        return { day: '—', month: '', full: '—' };
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return { day: '—', month: '', full: '—' };
    }

    return {
        day: new Intl.DateTimeFormat('id-ID', { day: '2-digit' }).format(date),
        month: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(
            date,
        ),
        full: new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
            date,
        ),
    };
}

/**
 * Agenda kegiatan sebagai timeline tanggal (bukan tabel kaku).
 */
export function AgendaSection({ items = [], className }: AgendaSectionProps) {
    return (
        <div
            data-testid="agenda-section"
            className={cn(
                'h-full rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-7 md:p-8',
                className,
            )}
        >
            <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--color-accent-gold)]/20 text-[var(--color-accent-gold-foreground)]">
                    <CalendarDays className="size-5" aria-hidden />
                </span>
                <h3 className="font-display text-xl font-semibold text-foreground">
                    Agenda Kegiatan
                </h3>
            </div>

            {items.length === 0 ? (
                <p className="mt-7 rounded-2xl border border-dashed border-[var(--hairline)] py-12 text-center text-sm text-muted-foreground">
                    Belum ada agenda kegiatan yang dipublikasikan.
                </p>
            ) : (
                <ul className="mt-6">
                    {items.slice(0, 5).map((item, index) => {
                        const date = parts(item.published_at);

                        return (
                            <li
                                key={item.id}
                                className="border-b border-[var(--hairline)] last:border-0"
                            >
                                <a
                                    href={item.url}
                                    data-testid={`agenda-item-${index}`}
                                    className="group flex items-center gap-5 py-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-card text-center shadow-[0_1px_2px_rgba(16,40,24,0.06)] transition-colors duration-300 group-hover:bg-[var(--brand-forest)]">
                                        <span className="font-display text-lg leading-none font-semibold text-foreground transition-colors group-hover:text-white">
                                            {date.day}
                                        </span>
                                        <span className="mt-0.5 text-[0.6rem] font-bold tracking-[0.12em] text-muted-foreground uppercase transition-colors group-hover:text-[var(--color-accent-gold)]">
                                            {date.month}
                                        </span>
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-[var(--brand-forest)]">
                                            {item.title}
                                        </span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            {item.place ?? date.full}
                                        </span>
                                    </span>
                                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </a>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
