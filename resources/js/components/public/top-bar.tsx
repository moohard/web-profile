import { Mail, MapPin, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TopBarProps = {
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    className?: string;
};

/**
 * Bilah atas portal: tanggal + kontak singkat (mirip PA Semarang).
 */
export function TopBar({ phone, email, address, className }: TopBarProps) {
    const today = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date());

    return (
        <div className={cn('bg-primary text-primary-foreground', className)}>
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 sm:text-sm lg:px-8">
                <p className="font-medium capitalize">{today}</p>
                <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {phone && (
                        <li>
                            <a
                                href={`tel:${phone.replace(/\s/g, '')}`}
                                className="inline-flex min-h-11 items-center gap-1.5 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary-foreground/60 focus-visible:outline-none"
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
                                className="inline-flex min-h-11 items-center gap-1.5 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary-foreground/60 focus-visible:outline-none"
                            >
                                <Mail
                                    className="size-3.5 shrink-0"
                                    aria-hidden
                                />
                                <span>{email}</span>
                            </a>
                        </li>
                    )}
                    {address && (
                        <li className="hidden max-w-xs truncate md:inline-flex md:items-center md:gap-1.5">
                            <MapPin className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{address}</span>
                        </li>
                    )}
                </ul>
            </div>
        </div>
    );
}
