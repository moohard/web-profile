import { Calendar, Eye, FileText, Gavel } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NumberTicker } from '@/components/ui/number-ticker';
import type { PublicUiStrings } from '@/types/public-ui-strings';
import { cn } from '@/lib/utils';

export interface StatsCounterProps {
    ui?: PublicUiStrings['stats'];
    stats?: {
        perkaraMasuk?: number;
        perkaraPutus?: number;
        sidangHariIni?: number;
        kunjunganWebsite?: number;
    };
    className?: string;
}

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

function formatNumberStatic(val: number): string {
    return new Intl.NumberFormat('id-ID').format(val);
}

/**
 * Band statistik pada latar hijau pekat: angka gold besar, tanpa kartu kotak.
 */
export function StatsCounter({ ui, stats, className }: StatsCounterProps) {
    const prefersReducedMotion = usePrefersReducedMotion();

    const statItems = [
        {
            id: 'perkara-masuk',
            label: ui?.perkara_masuk ?? 'Perkara Masuk',
            hint: ui?.perkara_masuk_hint ?? 'Tahun berjalan',
            value: stats?.perkaraMasuk ?? 0,
            icon: FileText,
        },
        {
            id: 'perkara-putus',
            label: ui?.perkara_putus ?? 'Perkara Putus',
            hint: ui?.perkara_putus_hint ?? 'Telah diputus',
            value: stats?.perkaraPutus ?? 0,
            icon: Gavel,
        },
        {
            id: 'sidang-hari-ini',
            label: ui?.sidang_hari_ini ?? 'Sidang Hari Ini',
            hint: ui?.sidang_hari_ini_hint ?? 'Agenda persidangan',
            value: stats?.sidangHariIni ?? 0,
            icon: Calendar,
        },
        {
            id: 'kunjungan-website',
            label: ui?.kunjungan_website ?? 'Kunjungan Website',
            hint: ui?.kunjungan_website_hint ?? 'Akses publik',
            value: stats?.kunjunganWebsite ?? 0,
            icon: Eye,
        },
    ];

    return (
        <div className={cn('relative', className)} data-testid="stats-section">
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4 lg:gap-x-6">
                {statItems.map((item) => {
                    const IconComponent = item.icon;

                    return (
                        <div
                            key={item.id}
                            data-testid={`stat-${item.id}`}
                            className="group relative pl-5 lg:pl-7"
                        >
                            <span
                                aria-hidden
                                className="absolute top-1 bottom-1 left-0 w-px bg-white/15"
                            />
                            <span
                                aria-hidden
                                className="absolute top-1 left-0 h-10 w-px bg-[var(--color-accent-gold)] transition-all duration-500 group-hover:h-16"
                            />
                            <div className="flex items-center gap-2 text-[0.68rem] font-semibold tracking-[0.2em] text-white/55 uppercase">
                                <IconComponent
                                    className="size-3.5 text-[var(--color-accent-gold)]"
                                    aria-hidden
                                />
                                {item.hint}
                            </div>
                            <div className="mt-3 font-display text-[1.25rem] leading-none font-semibold text-[var(--color-accent-gold)] tabular-nums sm:text-[2.25rem] md:text-[2.75rem]">
                                {prefersReducedMotion ? (
                                    <span>
                                        {formatNumberStatic(item.value)}
                                    </span>
                                ) : (
                                    <NumberTicker
                                        value={item.value}
                                        className="font-display text-[1.25rem] leading-none font-semibold text-[var(--color-accent-gold)] tabular-nums sm:text-[2.25rem] md:text-[2.75rem]"
                                    />
                                )}
                            </div>
                            <p className="mt-2 text-sm font-medium text-white/80">
                                {item.label}
                            </p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default StatsCounter;
