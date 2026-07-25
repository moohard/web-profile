import { ArrowRight, Scale } from 'lucide-react';
import { BorderBeam } from '@/components/ui/border-beam';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type CtaBannerProps = {
    title?: string;
    description?: string;
    href?: string;
    ctaLabel?: string;
    className?: string;
};

/**
 * Banner CTA utama (Direktori Putusan) dengan BorderBeam.
 */
export function CtaBanner({
    title = 'Direktori Putusan Pengadilan Agama Penajam',
    description = 'Akses putusan secara lebih mudah, cepat, dan tertata melalui Direktori Putusan Mahkamah Agung RI.',
    href = 'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html',
    ctaLabel = 'Lihat Direktori Putusan',
    className,
}: CtaBannerProps) {
    return (
        <section className={cn('py-8 md:py-12', className)}>
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="relative overflow-hidden rounded-2xl border bg-primary px-6 py-10 text-primary-foreground shadow-lg md:px-10 md:py-12">
                    <BorderBeam
                        size={100}
                        duration={10}
                        colorFrom="var(--color-accent-gold)"
                        colorTo="var(--color-accent-orange)"
                    />
                    <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                        <div className="max-w-2xl space-y-3">
                            <div className="flex size-12 items-center justify-center rounded-xl bg-primary-foreground/15">
                                <Scale className="size-6" aria-hidden />
                            </div>
                            <h2 className="text-xl font-bold tracking-tight md:text-2xl">
                                {title}
                            </h2>
                            <p className="text-sm text-primary-foreground/85 md:text-base">
                                {description}
                            </p>
                        </div>
                        <Button
                            asChild
                            size="lg"
                            className="h-12 shrink-0 bg-[var(--color-accent-gold)] font-bold text-[var(--color-accent-gold-foreground)] hover:bg-[var(--color-accent-gold)]/90"
                        >
                            <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {ctaLabel}
                                <ArrowRight className="size-4" aria-hidden />
                            </a>
                        </Button>
                    </div>
                </div>
            </div>
        </section>
    );
}
