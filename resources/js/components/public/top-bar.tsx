import { Clock, Mail, Phone } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

const noop = () => () => {};

export type TopBarProps = {
    phone?: string | null;
    email?: string | null;
    serviceHours?: { label: string; hours: string }[];
    className?: string;
};

/** Jam kerja hari kerja pertama sebagai ringkasan cepat. */
function weekdayHours(rows: { label: string; hours: string }[]): string | null {
    const row = rows.find(
        (item) => item.hours.trim().toLowerCase() !== 'tutup',
    );

    return row ? row.hours : null;
}

/** Status pelayanan berdasarkan zona waktu resmi WITA. */
function isServiceOpen(now: Date): boolean {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Makassar',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(now);
    const values = Object.fromEntries(
        parts.map((part) => [part.type, part.value]),
    );
    const minutes = Number(values.hour) * 60 + Number(values.minute);

    return (
        ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(values.weekday) &&
        minutes >= 480 &&
        minutes <= 990
    );
}

/**
 * Bilah atas: tanggal Indonesia, status pelayanan, dan kontak singkat.
 */
export function TopBar({
    phone,
    email,
    serviceHours = [],
    className,
}: TopBarProps) {
    const mounted = useSyncExternalStore(
        noop,
        () => true,
        () => false,
    );
    const now = mounted ? new Date() : null;

    const today = now
        ? new Intl.DateTimeFormat('id-ID', {
              timeZone: 'Asia/Makassar',
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          }).format(now)
        : 'Waktu layanan WITA';
    const hours = weekdayHours(serviceHours);
    const open = now ? isServiceOpen(now) : null;

    return (
        <div
            className={cn(
                'hidden bg-[var(--brand-forest-ink)] text-white/70 md:block',
                className,
            )}
            data-testid="top-bar"
        >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2 text-[0.72rem] sm:px-8 sm:text-xs lg:px-10">
                <div className="flex items-center gap-4">
                    <p className="inline-flex items-center gap-2 font-medium tracking-wide capitalize">
                        <span
                            aria-hidden
                            className="size-1.5 rotate-45 bg-[var(--color-accent-gold)]"
                        />
                        {today}
                    </p>
                    <span
                        data-testid="top-bar-status"
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold tracking-[0.1em] uppercase',
                            open === true
                                ? 'bg-[var(--color-accent-gold)]/18 text-[var(--color-accent-gold)]'
                                : 'bg-white/8 text-white/55',
                        )}
                    >
                        <span
                            className={cn(
                                'size-1.5 rounded-full',
                                open === true
                                    ? 'bg-[var(--color-accent-gold)]'
                                    : 'bg-white/45',
                            )}
                        />
                        {open === null
                            ? 'Memuat status'
                            : open
                              ? 'Pelayanan buka'
                              : 'Pelayanan tutup'}
                    </span>
                </div>

                <ul className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    {hours && (
                        <li className="hidden items-center gap-1.5 lg:inline-flex">
                            <Clock className="size-3.5 shrink-0" aria-hidden />
                            <span>Senin–Jumat {hours} WITA</span>
                        </li>
                    )}
                    {phone && (
                        <li>
                            <a
                                href={`tel:${phone.replace(/\s/g, '')}`}
                                data-testid="top-bar-phone"
                                className="inline-flex min-h-8 items-center gap-1.5 transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)]/60 focus-visible:outline-none"
                            >
                                <Phone
                                    className="size-3.5 shrink-0"
                                    aria-hidden
                                />
                                <span>{phone}</span>
                            </a>
                        </li>
                    )}
                    {email && (
                        <li>
                            <a
                                href={`mailto:${email}`}
                                data-testid="top-bar-email"
                                className="inline-flex min-h-8 items-center gap-1.5 transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)]/60 focus-visible:outline-none"
                            >
                                <Mail
                                    className="size-3.5 shrink-0"
                                    aria-hidden
                                />
                                <span>{email}</span>
                            </a>
                        </li>
                    )}
                </ul>
            </div>
        </div>
    );
}
