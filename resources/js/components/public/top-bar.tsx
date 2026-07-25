import { Mail, MapPin, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TopBarProps = {
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    className?: string;
};

/**
 * Bilah atas: tanggal + kontak singkat pada latar hijau paling gelap.
 */
export function TopBar({ phone, email, address, className }: TopBarProps) {
    const today = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date());

    return (
        <div
            className={cn(
                'bg-[var(--brand-forest-ink)] text-white/70',
                className,
            )}
            data-testid="top-bar"
        >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2 text-[0.72rem] sm:px-8 sm:text-xs lg:px-10">
                <p className="inline-flex items-center gap-2 font-medium tracking-wide capitalize">
                    <span
                        aria-hidden
                        className="size-1.5 rotate-45 bg-[var(--color-accent-gold)]"
                    />
                    {today}
                </p>
                <ul className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    {phone && (
                        <li>
                            <a
                                href={`tel:${phone.replace(/\s/g, '')}`}
                                className="inline-flex min-h-8 items-center gap-1.5 transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)]/60 focus-visible:outline-none"
                            >
                                <Phone className="size-3.5 shrink-0" aria-hidden />
                                <span>{phone}</span>
                            </a>
                        </li>
                    )}
                    {email && (
                        <li>
                            <a
                                href={`mailto:${email}`}
                                className="inline-flex min-h-8 items-center gap-1.5 transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)]/60 focus-visible:outline-none"
                            >
                                <Mail className="size-3.5 shrink-0" aria-hidden />
                                <span>{email}</span>
                            </a>
                        </li>
                    )}
                    {address && (
                        <li className="hidden max-w-sm items-center gap-1.5 truncate md:inline-flex">
                            <MapPin className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{address}</span>
                        </li>
                    )}
                </ul>
            </div>
        </div>
    );
}
