import { ExternalLink, Star } from 'lucide-react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type SurveyData = {
    skm: number;
    spak: number;
    spkp: number;
    respondents: number;
    period?: string | null;
    url?: string | null;
};

export type SurveyWidgetProps = {
    survey?: SurveyData | null;
    className?: string;
};

function ScoreCard({
    label,
    value,
    max,
    accent,
}: {
    label: string;
    value: number;
    max: number;
    accent: string;
}) {
    return (
        <div className="rounded-xl border bg-card p-5 text-center shadow-sm">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p
                className={cn(
                    'mt-2 text-3xl font-extrabold tabular-nums',
                    accent,
                )}
            >
                {Number.isInteger(value) ? value : value.toFixed(2)}
            </p>
            <p className="text-xs text-muted-foreground">/ {max}</p>
        </div>
    );
}

/**
 * Widget ringkas hasil survei (SKM / SPAK / SPKP) + tautan isi survei.
 */
export function SurveyWidget({ survey, className }: SurveyWidgetProps) {
    if (!survey) {
        return null;
    }

    return (
        <section
            className={cn('bg-muted/40 py-12 md:py-16', className)}
            aria-labelledby="survey-heading"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <SectionHeading
                        id="survey-heading"
                        title="Penilaian Pelayanan"
                        subtitle={
                            survey.period
                                ? `Periode ${survey.period}`
                                : 'Indeks kepuasan dan persepsi anti korupsi.'
                        }
                        className="mb-0"
                        eyebrow="Survei"
                    />
                    {survey.url && (
                        <Button asChild variant="default" className="h-11">
                            <a
                                href={survey.url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Isi Survei
                                <ExternalLink className="size-4" aria-hidden />
                            </a>
                        </Button>
                    )}
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <ScoreCard
                        label="SKM"
                        value={survey.skm}
                        max={4}
                        accent="text-primary"
                    />
                    <ScoreCard
                        label="SPAK"
                        value={survey.spak}
                        max={100}
                        accent="text-[var(--color-accent-gold-foreground)]"
                    />
                    <ScoreCard
                        label="SPKP"
                        value={survey.spkp}
                        max={100}
                        accent="text-[var(--color-accent-orange)]"
                    />
                </div>

                <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
                    <Star
                        className="size-4 text-[var(--color-accent-gold)]"
                        aria-hidden
                    />
                    {survey.respondents} responden
                </p>
            </div>
        </section>
    );
}
