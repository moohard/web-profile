import { Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { Marquee } from '@/components/ui/marquee';
import { cn } from '@/lib/utils';
import type { PublicUiStrings } from '@/types/public-ui-strings';

export interface ServiceMarqueeProps {
    ui?: PublicUiStrings['marquee'];
    services?: string[];
    items?: string[];
    className?: string;
    pauseOnHover?: boolean;
    repeat?: number;
}

/**
 * Pita layanan berjalan pada latar hijau pekat sebagai transisi antar section.
 */
export function ServiceMarquee({
    ui,
    services,
    items,
    className,
    pauseOnHover = true,
    repeat = 4,
}: ServiceMarqueeProps) {
    const [paused, setPaused] = useState(false);
    const displayServices = services?.length
        ? services
        : items?.length
          ? items
          : [];

    return (
        <section
            aria-label={ui?.aria_label ?? 'Ragam layanan'}
            data-testid="service-marquee"
            className={cn(
                'relative isolate w-full overflow-hidden bg-[var(--brand-forest-deep)] py-4 text-white',
                className,
            )}
        >
            <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[var(--brand-forest-deep)] to-transparent sm:w-28"
            />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--brand-forest-deep)] to-transparent sm:w-28"
            />

            <Marquee
                pauseOnHover={pauseOnHover}
                paused={paused}
                repeat={repeat}
                className="[--duration:42s] [--gap:2.5rem] motion-reduce:animate-none"
            >
                {displayServices.map((service, index) => (
                    <div
                        key={`${service}-${index}`}
                        className="flex items-center gap-3 text-xs font-medium tracking-wider text-white/85 uppercase sm:text-sm"
                    >
                        <span
                            aria-hidden
                            className="size-1.5 rotate-45 bg-[var(--color-accent-gold)]"
                        />
                        <span className="whitespace-nowrap">{service}</span>
                    </div>
                ))}
            </Marquee>
            <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                aria-pressed={paused}
                aria-label={
                    paused
                        ? (ui?.play ?? 'Putar pita layanan')
                        : (ui?.pause ?? 'Jeda pita layanan')
                }
                className="absolute top-1/2 right-4 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--brand-forest-ink)] text-white transition-colors hover:text-[var(--color-accent-gold)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none"
            >
                {paused ? (
                    <Play className="size-4" aria-hidden />
                ) : (
                    <Pause className="size-4" aria-hidden />
                )}
            </button>
        </section>
    );
}

export default ServiceMarquee;
