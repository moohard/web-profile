import { AgendaSection } from '@/components/public/home/agenda-section';
import type { AgendaItem } from '@/components/public/home/agenda-section';
import { SectionHeading } from '@/components/public/home/section-heading';
import { ServiceHours } from '@/components/public/home/service-hours';
import type { ServiceHourRow } from '@/components/public/home/service-hours';
import { cn } from '@/lib/utils';

export type HoursAgendaProps = {
    serviceHours?: ServiceHourRow[];
    serviceHoursNote?: string | null;
    agenda?: AgendaItem[];
    className?: string;
};

/**
 * Dua kolom: jadwal pelayanan + agenda kegiatan.
 */
export function HoursAgenda({
    serviceHours,
    serviceHoursNote,
    agenda = [],
    className,
}: HoursAgendaProps) {
    return (
        <section
            className={cn('py-12 md:py-16', className)}
            aria-labelledby="hours-agenda-heading"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <SectionHeading
                    id="hours-agenda-heading"
                    title="Jadwal & Agenda"
                    subtitle="Informasi jam pelayanan dan agenda kegiatan terbaru."
                    align="center"
                    eyebrow="Operasional"
                />
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <ServiceHours rows={serviceHours} note={serviceHoursNote} />
                    <AgendaSection items={agenda} />
                </div>
            </div>
        </section>
    );
}
