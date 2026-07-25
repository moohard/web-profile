import { Megaphone } from 'lucide-react';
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
    const message = (text && text.trim() !== '' ? text : DEFAULT_TEXT).trim();

    return (
        <div
            className={cn(
                'border-b border-[var(--color-accent-gold)]/25 bg-[color-mix(in_oklab,var(--accent-gold)_16%,var(--paper))] text-foreground',
                className,
            )}
            role="region"
            aria-label="Pengumuman"
            data-testid="announcement-ticker"
        >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-2 sm:px-8 lg:px-10">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-accent-gold)] px-3 py-1 text-[0.65rem] font-bold tracking-[0.16em] text-[var(--color-accent-gold-foreground)] uppercase">
                    <Megaphone className="size-3.5" aria-hidden />
                    Info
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
                        repeat={3}
                        className="[--duration:45s] [--gap:4rem] py-0 motion-reduce:animate-none"
                    >
                        <p className="text-xs font-medium whitespace-nowrap sm:text-sm">
                            {message}
                        </p>
                    </Marquee>
                </div>
            </div>
        </div>
    );
}
