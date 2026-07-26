import {
    BarChart3,
    Eye,
    ExternalLink,
    HeartHandshake,
    RefreshCw,
    ShieldCheck,
    Users,
    Workflow,
    ZoomIn,
} from 'lucide-react';
import { EmptyState } from '@/components/public/empty-state';
import { Reveal } from '@/components/public/reveal';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export type IntegrityZoneItem = {
    id: number | string;
    title: string;
    image_path?: string | null;
    link?: string | null;
};

export interface IntegrityZonesProps {
    integrityZones?: IntegrityZoneItem[];
    className?: string;
}

/** Ikon area perubahan Zona Integritas berdasarkan kata kunci judul. */
function areaIcon(title: string) {
    const t = title.toLowerCase();

    if (t.includes('perubahan')) {
        return RefreshCw;
    }

    if (t.includes('tata laksana')) {
        return Workflow;
    }

    if (t.includes('sdm')) {
        return Users;
    }

    if (t.includes('akuntabilitas')) {
        return BarChart3;
    }

    if (t.includes('pengawasan')) {
        return Eye;
    }

    if (t.includes('pelayanan')) {
        return HeartHandshake;
    }

    return ShieldCheck;
}

/**
 * Zona Integritas: pratinjau dokumen dalam kartu gambar dengan dialog.
 */
export function IntegrityZones({
    integrityZones = [],
    className,
}: IntegrityZonesProps) {
    if (!integrityZones || integrityZones.length === 0) {
        return (
            <EmptyState
                icon={ShieldCheck}
                title="Belum ada data Zona Integritas"
                description="Dokumen dan area pembangunan Zona Integritas akan tampil di sini."
            />
        );
    }

    return (
        <div
            className={cn(
                'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4',
                className,
            )}
            data-testid="integrity-grid"
        >
            {integrityZones.map((zone, index) => {
                const isExternal = zone.link?.startsWith('http');
                const AreaIcon = areaIcon(zone.title);

                return (
                    <Reveal key={zone.id} delay={Math.min(0.06 * index, 0.3)}>
                        <Dialog>
                            <DialogTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`Pratinjau ${zone.title}`}
                                    data-testid={`integrity-${index}`}
                                    className="group w-full overflow-hidden rounded-[1.25rem] border border-[var(--hairline)] bg-card text-left transition-all duration-500 hover:-translate-y-1 hover:border-[var(--brand-forest)]/35 hover:shadow-[0_24px_50px_-34px_rgba(16,40,24,0.4)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <span className="relative block aspect-[16/10] w-full overflow-hidden bg-[var(--brand-forest-deep)]">
                                        {zone.image_path ? (
                                            <img
                                                src={zone.image_path}
                                                alt={zone.title}
                                                className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                                            />
                                        ) : (
                                            <>
                                                <span
                                                    aria-hidden
                                                    className="motif-geometric absolute inset-0 opacity-[0.12]"
                                                />
                                                <span className="relative flex size-full flex-col items-center justify-center gap-3 text-[var(--color-accent-gold)]">
                                                    <AreaIcon
                                                        className="size-9"
                                                        aria-hidden
                                                    />
                                                    <span className="text-[0.6rem] font-bold tracking-[0.18em] text-white/60 uppercase">
                                                        Area {index + 1}
                                                    </span>
                                                </span>
                                            </>
                                        )}
                                        <span className="absolute inset-0 flex items-end justify-start bg-gradient-to-t from-[var(--brand-forest-ink)]/75 via-transparent to-transparent p-4 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-gold)] px-3 py-1.5 text-[0.68rem] font-bold text-[var(--color-accent-gold-foreground)] uppercase">
                                                <ZoomIn className="size-3.5" />
                                                Pratinjau
                                            </span>
                                        </span>
                                    </span>
                                    <span className="block p-5">
                                        <span className="line-clamp-2 font-display text-base leading-snug font-semibold text-foreground transition-colors group-hover:text-[var(--brand-forest)]">
                                            {zone.title}
                                        </span>
                                    </span>
                                </button>
                            </DialogTrigger>

                            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                                <DialogHeader>
                                    <DialogTitle className="font-display">
                                        {zone.title}
                                    </DialogTitle>
                                    <DialogDescription>
                                        Pratinjau dokumen / sertifikat Zona
                                        Integritas
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="mt-2 flex flex-col items-center justify-center gap-4">
                                    {zone.image_path ? (
                                        <div className="relative w-full overflow-hidden rounded-xl border bg-muted">
                                            <img
                                                src={zone.image_path}
                                                alt={zone.title}
                                                className="mx-auto h-auto max-h-[60vh] w-full object-contain"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex h-48 w-full items-center justify-center rounded-xl bg-muted text-muted-foreground">
                                            <ShieldCheck className="mr-2 size-8 opacity-40" />
                                            <span>
                                                Tidak ada gambar sertifikat.
                                            </span>
                                        </div>
                                    )}

                                    {zone.link && (
                                        <div className="flex w-full justify-end">
                                            <a
                                                href={zone.link}
                                                target={
                                                    isExternal
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--brand-forest)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-forest-deep)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                            >
                                                Buka tautan resmi
                                                <ExternalLink className="size-4" />
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </DialogContent>
                        </Dialog>
                    </Reveal>
                );
            })}
        </div>
    );
}
