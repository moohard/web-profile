import { AgendaSection } from '@/components/public/home/agenda-section';
import type { AgendaItem } from '@/components/public/home/agenda-section';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import { ServiceHours } from '@/components/public/home/service-hours';
import type { ServiceHourRow } from '@/components/public/home/service-hours';
import { Reveal } from '@/components/public/reveal';

export type HoursAgendaProps = {
    serviceHours?: ServiceHourRow[];
    serviceHoursNote?: string | null;
    agenda?: AgendaItem[];
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    className?: string;
};

/**
 * Jam pelayanan + agenda kegiatan dalam dua kolom asimetris.
 */
export function HoursAgenda({
    serviceHours,
    serviceHoursNote,
    agenda = [],
    eyebrow = 'Operasional',
    title = 'Jam pelayanan & agenda kegiatan',
    subtitle = 'Rencanakan kunjungan Anda dan ikuti kegiatan resmi pengadilan.',
    className,
}: HoursAgendaProps) {
    return (
        <Section
            tone="paper"
            space="md"
            labelledBy="hours-agenda-heading"
            className={className}
        >
            <SectionHeading
                id="hours-agenda-heading"
                title={title}
                subtitle={subtitle}
                eyebrow={eyebrow}
            />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[0.8fr_1.2fr]">
                <Reveal>
                    <ServiceHours rows={serviceHours} note={serviceHoursNote} />
                </Reveal>
                <Reveal delay={0.1}>
                    <AgendaSection items={agenda} />
                </Reveal>
            </div>
        </Section>
    );
}
