import { CalendarDays } from 'lucide-react';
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

function formatDate(dateString?: string | null): string {
    if (!dateString) {
        return '—';
    }

    try {
        const date = new Date(dateString);

        if (Number.isNaN(date.getTime())) {
            return '—';
        }

        return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
            date,
        );
    } catch {
        return '—';
    }
}

/**
 * Daftar agenda kegiatan (dari posts type agenda atau empty state).
 */
export function AgendaSection({ items = [], className }: AgendaSectionProps) {
    return (
        <div
            className={cn('rounded-xl border bg-card p-6 shadow-sm', className)}
        >
            <div className="mb-4 flex items-center gap-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-[var(--color-accent-gold)]/25 text-[var(--color-accent-gold-foreground)]">
                    <CalendarDays className="size-5" aria-hidden />
                </span>
                <h3 className="text-lg font-bold">Agenda Kegiatan</h3>
            </div>

            {items.length === 0 ? (
                <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                    Belum ada agenda kegiatan yang dipublikasikan.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[320px] text-left text-sm">
                        <thead>
                            <tr className="border-b text-xs tracking-wide text-muted-foreground uppercase">
                                <th className="py-2 pr-3 font-semibold">
                                    Kegiatan
                                </th>
                                <th className="py-2 font-semibold">Tanggal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => (
                                <tr
                                    key={item.id}
                                    className="border-b border-border/50 last:border-0"
                                >
                                    <td className="py-3 pr-3">
                                        <a
                                            href={item.url}
                                            className="font-medium text-foreground hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                        >
                                            {item.title}
                                        </a>
                                    </td>
                                    <td className="py-3 whitespace-nowrap text-muted-foreground">
                                        {formatDate(item.published_at)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
