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
 * Kartu jadwal pelayanan.
 */
export function ServiceHours({
    rows = DEFAULT_ROWS,
    note = 'Jadwal dapat menyesuaikan ketentuan cuti bersama dan libur nasional.',
    className,
}: ServiceHoursProps) {
    return (
        <div
            className={cn('rounded-xl border bg-card p-6 shadow-sm', className)}
        >
            <div className="mb-4 flex items-center gap-2">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Clock className="size-5" aria-hidden />
                </span>
                <h3 className="text-lg font-bold">Jadwal Pelayanan</h3>
            </div>
            <ul className="space-y-3">
                {rows.map((row) => (
                    <li
                        key={row.label}
                        className="flex items-start justify-between gap-4 border-b border-border/60 pb-3 last:border-0 last:pb-0"
                    >
                        <div>
                            <p className="text-sm font-semibold">{row.label}</p>
                            {row.note && (
                                <p className="text-xs text-muted-foreground">
                                    {row.note}
                                </p>
                            )}
                        </div>
                        <p
                            className={cn(
                                'shrink-0 text-sm font-bold',
                                row.closed
                                    ? 'text-[var(--color-accent-orange)]'
                                    : 'text-primary',
                            )}
                        >
                            {row.hours}
                        </p>
                    </li>
                ))}
            </ul>
            {note && (
                <p className="mt-4 text-xs text-muted-foreground">{note}</p>
            )}
        </div>
    );
}
