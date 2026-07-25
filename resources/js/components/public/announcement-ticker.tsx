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
 * Ticker pengumuman beranda (Magic UI Marquee).
 */
export function AnnouncementTicker({
    text,
    className,
}: AnnouncementTickerProps) {
    const message = (text && text.trim() !== '' ? text : DEFAULT_TEXT).trim();

    return (
        <div
            className={cn(
                'border-b bg-[var(--color-accent-gold)]/15 text-foreground',
                className,
            )}
            role="region"
            aria-label="Pengumuman"
        >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[var(--color-accent-gold)] px-2.5 py-1 text-xs font-bold text-[var(--color-accent-gold-foreground)]">
                    <Megaphone className="size-3.5" aria-hidden />
                    Info
                </span>
                <div className="relative min-w-0 flex-1 overflow-hidden">
                    <Marquee
                        pauseOnHover
                        className="[--duration:40s] [--gap:3rem] motion-reduce:animate-none"
                    >
                        <p className="text-xs font-medium sm:text-sm">
                            {message}
                        </p>
                        <p
                            className="text-xs font-medium sm:text-sm"
                            aria-hidden
                        >
                            {message}
                        </p>
                    </Marquee>
                </div>
            </div>
        </div>
    );
}
