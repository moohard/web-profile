import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ServiceHourRow = {
    label: string;
    hours: string;
    note?: string;
    closed?: boolean;
};

export type ServiceHoursProps = {
    rows?: ServiceHourRow[];
    note?: string | null;
    className?: string;
};

const DEFAULT_ROWS: ServiceHourRow[] = [
    {
        label: 'Senin – Kamis',
        hours: '08.00 – 16.30',
        note: 'Istirahat 12.00–13.00',
    },
    {
        label: 'Jumat',
        hours: '08.00 – 16.30',
        note: 'Istirahat 11.30–13.00',
    },
    {
        label: 'Sabtu – Minggu',
        hours: 'Tutup',
        closed: true,
    },
    {
        label: 'Libur Nasional',
        hours: 'Tutup',
        closed: true,
    },
];

/**
 * Kartu jam pelayanan bernada hijau pekat sebagai penyeimbang visual.
 */
export function ServiceHours({
    rows = DEFAULT_ROWS,
    note = 'Jadwal dapat menyesuaikan ketentuan cuti bersama dan libur nasional.',
    className,
}: ServiceHoursProps) {
    return (
        <div
            data-testid="service-hours"
            className={cn(
                'relative isolate h-full overflow-hidden rounded-[1.25rem] bg-[var(--brand-forest-deep)] p-7 text-white md:p-8',
                className,
            )}
        >
            <span
                aria-hidden
                className="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
            />
            <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--color-accent-gold)]/18 text-[var(--color-accent-gold)]">
                    <Clock className="size-5" aria-hidden />
                </span>
                <h3 className="font-display text-xl font-semibold">
                    Jam Pelayanan
                </h3>
            </div>

            <ul className="mt-7 space-y-0">
                {rows.map((row) => (
                    <li
                        key={row.label}
                        className="flex items-start justify-between gap-4 border-b border-white/10 py-3.5 last:border-0"
                    >
                        <div>
                            <p className="text-sm font-semibold text-white">
                                {row.label}
                            </p>
                            {row.note && (
                                <p className="mt-0.5 text-xs text-white/50">
                                    {row.note}
                                </p>
                            )}
                        </div>
                        <p
                            className={cn(
                                'shrink-0 text-sm font-bold tabular-nums',
                                row.closed
                                    ? 'text-[var(--color-accent-orange)]'
                                    : 'text-[var(--color-accent-gold)]',
                            )}
                        >
                            {row.hours}
                        </p>
                    </li>
                ))}
            </ul>

            {note && <p className="mt-6 text-xs text-white/50">{note}</p>}
        </div>
    );
}
