import { Calendar, Eye, FileText, Gavel } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NumberTicker } from '@/components/ui/number-ticker';
import { cn } from '@/lib/utils';

export interface StatsCounterProps {
    stats?: {
        perkaraMasuk?: number;
        perkaraPutus?: number;
        sidangHariIni?: number;
        kunjunganWebsite?: number;
    };
    className?: string;
}

/**
 * Custom hook untuk mendeteksi preferensi reduced motion dari pengguna.
 */
function usePrefersReducedMotion(): boolean {
    const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
        if (typeof window !== 'undefined' && window.matchMedia) {
            return window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches;
        }

        return false;
    });

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) {
            return;
        }

        const mediaQuery = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        );

        const handleChange = (event: MediaQueryListEvent) => {
            setPrefersReducedMotion(event.matches);
        };

        mediaQuery.addEventListener('change', handleChange);

        return () => {
            mediaQuery.removeEventListener('change', handleChange);
        };
    }, []);

    return prefersReducedMotion;
}

/**
 * Format angka ke string statistik dengan pemisah ribuan lokal id-ID.
 */
function formatNumberStatic(val: number): string {
    return new Intl.NumberFormat('id-ID').format(val);
}

export function StatsCounter({ stats, className }: StatsCounterProps) {
    const prefersReducedMotion = usePrefersReducedMotion();

    const statItems = [
        {
            id: 'perkara-masuk',
            label: 'Perkara Masuk',
            value: stats?.perkaraMasuk ?? 0,
            icon: FileText,
            colorClass:
                'text-[var(--color-accent-green)] bg-[var(--color-accent-green)]/10',
            borderClass: 'hover:border-[var(--color-accent-green)]/40',
        },
        {
            id: 'perkara-putus',
            label: 'Perkara Putus',
            value: stats?.perkaraPutus ?? 0,
            icon: Gavel,
            colorClass:
                'text-[var(--color-accent-gold)] bg-[var(--color-accent-gold)]/10',
            borderClass: 'hover:border-[var(--color-accent-gold)]/50',
        },
        {
            id: 'sidang-hari-ini',
            label: 'Sidang Hari Ini',
            value: stats?.sidangHariIni ?? 0,
            icon: Calendar,
            colorClass:
                'text-[var(--color-accent-orange)] bg-[var(--color-accent-orange)]/10',
            borderClass: 'hover:border-[var(--color-accent-orange)]/50',
        },
        {
            id: 'kunjungan-website',
            label: 'Kunjungan Website',
            value: stats?.kunjunganWebsite ?? 0,
            icon: Eye,
            colorClass: 'text-primary bg-primary/10',
            borderClass: 'hover:border-primary/40',
        },
    ];

    return (
        <section className={cn('py-12 md:py-16', className)}>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-8 text-center md:mb-12">
                    <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                        Statistik Pelayanan & Perkara
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground md:text-base">
                        Capaian penanganan perkara dan statistik aktivitas
                        Pengadilan Agama Penajam.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {statItems.map((item) => {
                        const IconComponent = item.icon;

                        return (
                            <div
                                key={item.id}
                                className={cn(
                                    'flex flex-col items-center justify-between rounded-xl border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:shadow-md',
                                    item.borderClass,
                                )}
                            >
                                <div
                                    className={cn(
                                        'mb-4 flex size-12 items-center justify-center rounded-lg',
                                        item.colorClass,
                                    )}
                                >
                                    <IconComponent className="size-6" />
                                </div>

                                <div className="space-y-1">
                                    <div className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
                                        {prefersReducedMotion ? (
                                            <span>
                                                {formatNumberStatic(item.value)}
                                            </span>
                                        ) : (
                                            <NumberTicker
                                                value={item.value}
                                                className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl"
                                            />
                                        )}
                                    </div>

                                    <p className="text-sm font-medium text-muted-foreground">
                                        {item.label}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

export default StatsCounter;
