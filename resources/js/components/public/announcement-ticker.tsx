import { ChevronRight, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { Marquee } from '@/components/ui/marquee';
import { cn } from '@/lib/utils';

export type AnnouncementTickerProps = {
    text?: string | null;
    className?: string;
};

const DEFAULT_TEXT =
    'Selamat datang di Website Resmi Pengadilan Agama Penajam. Hindari praktik percaloan — urus perkara secara mandiri atau melalui e-Court. Mari wujudkan WBK dan WBBM bersama.';

/**
 * Ticker pengumuman dengan fade di kedua sisi agar teks tidak tampak terpotong.
 */
export function AnnouncementTicker({
    text,
    className,
}: AnnouncementTickerProps) {
    const [paused, setPaused] = useState(false);
    const message = (text && text.trim() !== '' ? text : DEFAULT_TEXT).trim();

    return (
        <div
            className={cn(
                'border-b border-[var(--color-accent-gold)]/25 bg-[color-mix(in_oklab,var(--accent-gold)_14%,var(--paper))] text-foreground',
                className,
            )}
            role="region"
            aria-label="Pengumuman"
            data-testid="announcement-ticker"
        >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--brand-forest-ink)] px-3 py-1 text-xs font-bold tracking-[0.14em] text-white uppercase shadow-xs">
                    Informasi
                    <ChevronRight
                        className="size-3.5 text-[var(--color-accent-gold)]"
                        aria-hidden
                    />
                </span>
                <div className="relative min-w-0 flex-1 overflow-hidden">
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[color-mix(in_oklab,var(--accent-gold)_16%,var(--paper))] to-transparent"
                    />
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[color-mix(in_oklab,var(--accent-gold)_16%,var(--paper))] to-transparent"
                    />
                    <Marquee
                        pauseOnHover
                        paused={paused}
                        repeat={3}
                        className="py-0 [--duration:45s] [--gap:4rem] motion-reduce:animate-none"
                    >
                        <p className="text-xs font-medium whitespace-nowrap sm:text-sm">
                            {message}
                        </p>
                    </Marquee>
                </div>
                <button
                    type="button"
                    onClick={() => setPaused((value) => !value)}
                    aria-pressed={paused}
                    aria-label={paused ? 'Putar pengumuman' : 'Jeda pengumuman'}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {paused ? (
                        <Play className="size-4" aria-hidden />
                    ) : (
                        <Pause className="size-4" aria-hidden />
                    )}
                </button>
            </div>
        </div>
    );
}
