import { Marquee } from '@/components/ui/marquee';
import { cn } from '@/lib/utils';

export interface ServiceMarqueeProps {
    services?: string[];
    items?: string[];
    className?: string;
    pauseOnHover?: boolean;
    repeat?: number;
}

export const DEFAULT_SERVICE_LABELS = [
    'Pendaftaran Perkara Online (E-Court)',
    'Pos Bantuan Hukum (Posbakum)',
    'Aplikasi SIPP & Info Perkara',
    'Gugatan Mandiri & Anjungan Mandiri',
    'Pengaduan Masyarakat (SIWAS)',
    'Prodeo - Bantuan Hukum Gratis',
    'Aplikasi Sidang Keliling',
    'Validasi Akta Cerai Online',
    'Antrean Sidang Online',
    'Pengambilan Produk Pengadilan',
];

export function ServiceMarquee({
    services,
    items,
    className,
    pauseOnHover = true,
    repeat = 4,
}: ServiceMarqueeProps) {
    const displayServices = services || items || DEFAULT_SERVICE_LABELS;

    return (
        <section
            className={cn(
                'relative w-full overflow-hidden py-4 sm:py-6',
                className,
            )}
        >
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-background to-transparent sm:w-24" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-background to-transparent sm:w-24" />

            <Marquee
                pauseOnHover={pauseOnHover}
                repeat={repeat}
                className="[--duration:35s] [--gap:1.25rem] motion-reduce:animate-none"
            >
                {displayServices.map((service, index) => (
                    <div
                        key={`${service}-${index}`}
                        className="group/item flex items-center gap-2.5 rounded-full border border-neutral-200/80 bg-background/90 px-4 py-2 text-xs font-medium text-neutral-800 shadow-xs transition-all duration-300 hover:border-[var(--color-accent-green)]/60 hover:bg-neutral-50 hover:shadow-sm motion-reduce:animate-none sm:px-5 sm:py-2.5 sm:text-sm dark:border-neutral-800/80 dark:bg-background/90 dark:text-neutral-200 dark:hover:border-[var(--color-accent-green)]/60 dark:hover:bg-neutral-900"
                    >
                        <span className="h-2 w-2 rounded-full bg-[var(--color-accent-green)] transition-transform duration-300 group-hover/item:scale-125" />
                        <span className="whitespace-nowrap">{service}</span>
                    </div>
                ))}
            </Marquee>
        </section>
    );
}

export default ServiceMarquee;
