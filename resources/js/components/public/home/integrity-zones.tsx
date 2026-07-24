import { ShieldCheck, ExternalLink, ZoomIn } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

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

export function IntegrityZones({
    integrityZones = [],
    className,
}: IntegrityZonesProps) {
    if (!integrityZones || integrityZones.length === 0) {
        return (
            <div className={className}>
                <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada data Zona Integritas.
                </p>
            </div>
        );
    }

    return (
        <div className={className}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {integrityZones.map((zone) => {
                    const isExternalLink = zone.link?.startsWith('http');

                    return (
                        <Dialog key={zone.id}>
                            <DialogTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`Pratinjau ${zone.title}`}
                                    className="group w-full rounded-xl text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                >
                                    <Card className="flex h-full flex-col overflow-hidden transition-all duration-200 group-hover:border-primary/50 group-hover:shadow-md">
                                        {zone.image_path ? (
                                            <div className="relative aspect-video w-full overflow-hidden bg-muted">
                                                <img
                                                    src={zone.image_path}
                                                    alt={zone.title}
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
                                                        <ZoomIn className="size-3.5" />{' '}
                                                        Pratinjau
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex aspect-video w-full items-center justify-center bg-muted/50 text-muted-foreground">
                                                <ShieldCheck className="size-12 opacity-40" />
                                            </div>
                                        )}

                                        <CardHeader>
                                            <CardTitle className="line-clamp-2 text-base leading-snug font-bold group-hover:text-primary">
                                                {zone.title}
                                            </CardTitle>
                                        </CardHeader>
                                    </Card>
                                </button>
                            </DialogTrigger>

                            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                                <DialogHeader>
                                    <DialogTitle>{zone.title}</DialogTitle>
                                    <DialogDescription>
                                        Pratinjau dokumen / sertifikat Zona
                                        Integritas
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="mt-2 flex flex-col items-center justify-center gap-4">
                                    {zone.image_path ? (
                                        <div className="relative w-full overflow-hidden rounded-lg border bg-muted">
                                            <img
                                                src={zone.image_path}
                                                alt={zone.title}
                                                className="mx-auto h-auto max-h-[60vh] w-full object-contain"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex h-48 w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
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
                                                    isExternalLink
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                            >
                                                <span>Buka Tautan Resmi</span>
                                                <ExternalLink className="size-4" />
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </DialogContent>
                        </Dialog>
                    );
                })}
            </div>
        </div>
    );
}
