import { ExternalLink, Star, Users } from 'lucide-react';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Reveal } from '@/components/public/reveal';
import type { PublicUiStrings } from '@/types/public-ui-strings';

export type SurveyData = {
    skm: number;
    spak: number;
    spkp: number;
    respondents: number;
    period?: string | null;
    url?: string | null;
};

export type SurveyWidgetProps = {
    ui?: PublicUiStrings['survey'];
    survey?: SurveyData | null;
    eyebrow?: string;
    title?: string;
    subtitle?: string | null;
    className?: string;
};

function ScoreBar({
    label,
    caption,
    value,
    max,
}: {
    label: string;
    caption: string;
    value: number;
    max: number;
}) {
    const percent = Math.max(0, Math.min(100, (value / max) * 100));

    return (
        <div data-testid={`survey-${label.toLowerCase()}`}>
            <div className="flex items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase">
                        {label}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground/80">
                        {caption}
                    </p>
                </div>
                <p className="font-display text-3xl leading-none font-semibold text-foreground tabular-nums">
                    {Number.isInteger(value) ? value : value.toFixed(2)}
                    <span className="ml-1 text-sm font-medium text-muted-foreground">
                        /{max}
                    </span>
                </p>
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--brand-forest)] via-[var(--color-accent-gold)] to-[var(--color-accent-orange)] transition-[width] duration-1000"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
}

/**
 * Ringkasan hasil survei layanan (SKM / SPAK / SPKP) dengan bar progres.
 */
export function SurveyWidget({
    ui,
    survey,
    eyebrow,
    title,
    subtitle,
    className,
}: SurveyWidgetProps) {
    const resolvedEyebrow = eyebrow ?? ui?.eyebrow ?? 'Survei Layanan';
    const resolvedTitle =
        title ?? ui?.title ?? 'Suara masyarakat atas layanan kami';

    if (!survey) {
        return null;
    }

    return (
        <Section
            tone="white"
            space="sm"
            labelledBy="survey-heading"
            className={className}
        >
            <div className="grid gap-8 md:grid-cols-[0.85fr_1.15fr] md:items-center md:gap-10 lg:gap-16">
                <div>
                    <SectionHeading
                        id="survey-heading"
                        title={resolvedTitle}
                        subtitle={
                            subtitle ||
                            (survey.period
                                ? (
                                      ui?.subtitle_period ??
                                      'Hasil pengukuran periode :period.'
                                  ).replace(':period', survey.period)
                                : (ui?.subtitle_default ??
                                  'Indeks kepuasan masyarakat dan persepsi anti korupsi.'))
                        }
                        eyebrow={resolvedEyebrow}
                        className="mb-6"
                    />
                    <p className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--paper)] px-4 py-2 text-xs font-semibold text-muted-foreground">
                        <Users className="size-3.5" aria-hidden />
                        {(ui?.respondents ?? ':count responden').replace(
                            ':count',
                            String(survey.respondents),
                        )}
                    </p>
                    {survey.url && (
                        <div className="mt-7">
                            <a
                                href={survey.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-testid="survey-cta"
                                className="group inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[var(--brand-forest)] px-6 text-sm font-bold text-white transition-all duration-300 hover:bg-[var(--brand-forest-deep)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                                <Star
                                    className="size-4 text-[var(--color-accent-gold)]"
                                    aria-hidden
                                />
                                {ui?.cta ?? 'Isi survei layanan'}
                                <ExternalLink className="size-3.5 opacity-70" />
                            </a>
                        </div>
                    )}
                </div>

                <Reveal>
                    <div className="space-y-9 rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-7 md:p-9">
                        <ScoreBar
                            label="SKM"
                            caption={
                                ui?.skm_caption ?? 'Indeks Kepuasan Masyarakat'
                            }
                            value={survey.skm}
                            max={4}
                        />
                        <ScoreBar
                            label="SPAK"
                            caption={
                                ui?.spak_caption ??
                                'Survei Persepsi Anti Korupsi'
                            }
                            value={survey.spak}
                            max={100}
                        />
                        <ScoreBar
                            label="SPKP"
                            caption={
                                ui?.spkp_caption ??
                                'Survei Persepsi Kualitas Pelayanan'
                            }
                            value={survey.spkp}
                            max={100}
                        />
                    </div>
                </Reveal>
            </div>
        </Section>
    );
}
