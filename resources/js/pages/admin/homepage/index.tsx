import { Head, Link, useForm } from '@inertiajs/react';
import {
    Eye,
    ExternalLink,
    Film,
    Info,
    Plus,
    Save,
    Trash2,
} from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useRef, useState } from 'react';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { UnsavedChangesDialog } from '@/components/admin/unsaved-changes-dialog';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { resolveRovingIndex } from '@/lib/keyboard-nav';
import { dashboard } from '@/routes/admin';
import { index as homepageIndex, updateSection } from '@/routes/admin/homepage';

type SectionMeta = {
    key: string;
    order: number;
    title: string;
    summary: string;
    manageUrl: string | null;
    manageLabel: string | null;
};

type HomepageSiteData = {
    hero_enabled: boolean;
    hero_media_type: 'image' | 'video';
    hero_media_path: string | null;
    hero_cta_link: string | null;
    stats_perkara_masuk: number;
    stats_perkara_putus: number;
    stats_sidang_hari_ini: number;
    stats_kunjungan: number;
    survey_skm: number;
    survey_spak: number;
    survey_spkp: number;
    survey_respondents: number;
    survey_period: string | null;
    survey_url: string | null;
    direktori_putusan_url: string | null;
};

type ServiceHourRow = {
    label: string;
    hours: string;
    note: string | null;
    closed: boolean;
};

type SectionHeadingFields = {
    eyebrow: string;
    title: string;
    subtitle: string;
};

type HomepageTranslationsData = {
    hero_heading: Record<number, string>;
    hero_subheading: Record<number, string>;
    hero_cta_text: Record<number, string>;
    announcement_ticker: Record<number, string>;
    marquee_items: Record<number, string[]>;
    service_hours: Record<number, ServiceHourRow[]>;
    service_hours_note: Record<number, string>;
    homepage_section_texts: Record<
        string,
        Record<number, SectionHeadingFields>
    >;
    direktori_putusan_title: Record<number, string>;
    direktori_putusan_description: Record<number, string>;
    direktori_putusan_cta: Record<number, string>;
};

const MAX_SERVICE_HOUR_ROWS = 14;

const INDEXED_LANG_PREFIXES = new Set([
    'hero_heading',
    'hero_subheading',
    'hero_cta_text',
    'announcement_ticker',
    'marquee_items',
    'service_hours',
    'service_hours_note',
    'section_heading',
    'direktori_putusan_title',
    'direktori_putusan_description',
    'direktori_putusan_cta',
]);

/**
 * Deteksi apakah objek errors suatu form memiliki minimal satu error untuk
 * indeks bahasa `langIndex` (mis. `hero_heading.1.value` atau
 * `service_hours.1.rows.0.label`).
 */
function hasErrorsForLanguageIndex(
    errors: Record<string, string | undefined>,
    langIndex: number,
): boolean {
    if (langIndex < 0) {
        return false;
    }

    return Object.entries(errors).some(([key, message]) => {
        if (!message) {
            return false;
        }

        const parts = key.split('.');

        return (
            parts.length >= 2 &&
            INDEXED_LANG_PREFIXES.has(parts[0] ?? '') &&
            Number(parts[1]) === langIndex
        );
    });
}

function SectionUnmappedErrors({
    errors,
    activeLangIndex,
    mappedKeys,
}: {
    errors: Record<string, string | undefined>;
    activeLangIndex: number;
    mappedKeys: readonly string[];
}) {
    const mappedSet = new Set(mappedKeys);
    const messages: string[] = [];

    for (const [key, message] of Object.entries(errors)) {
        if (!message || mappedSet.has(key)) {
            continue;
        }

        const parts = key.split('.');

        if (
            parts.length >= 2 &&
            INDEXED_LANG_PREFIXES.has(parts[0] ?? '') &&
            Number(parts[1]) !== activeLangIndex
        ) {
            continue;
        }

        if (!messages.includes(message)) {
            messages.push(message);
        }
    }

    if (messages.length === 0) {
        return null;
    }

    return (
        <div
            role="alert"
            className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2"
        >
            {messages.map((msg) => (
                <InputError key={msg} message={msg} />
            ))}
        </div>
    );
}

function buildHeadingInitial(
    sectionKey: string,
    languages: LanguageOption[],
    translations: HomepageTranslationsData,
): Record<number, SectionHeadingFields> {
    const existing = translations.homepage_section_texts[sectionKey] ?? {};

    return Object.fromEntries(
        languages.map((lang) => [
            lang.id,
            {
                eyebrow: existing[lang.id]?.eyebrow ?? '',
                title: existing[lang.id]?.title ?? '',
                subtitle: existing[lang.id]?.subtitle ?? '',
            },
        ]),
    );
}

function HeadingInputs({
    idPrefix,
    activeLangId,
    activeLangIndex,
    activeLangCode,
    defaultTitle,
    headings,
    errors,
    onChange,
}: {
    idPrefix: string;
    activeLangId: number;
    activeLangIndex: number;
    activeLangCode: string;
    defaultTitle: string;
    headings: Record<number, SectionHeadingFields>;
    errors: Record<string, string | undefined>;
    onChange: (field: keyof SectionHeadingFields, value: string) => void;
}) {
    const current = headings[activeLangId] ?? {
        eyebrow: '',
        title: '',
        subtitle: '',
    };
    const eyebrowError =
        activeLangIndex >= 0
            ? errors[`section_heading.${activeLangIndex}.eyebrow`]
            : undefined;
    const titleError =
        activeLangIndex >= 0
            ? errors[`section_heading.${activeLangIndex}.title`]
            : undefined;
    const subtitleError =
        activeLangIndex >= 0
            ? errors[`section_heading.${activeLangIndex}.subtitle`]
            : undefined;

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="space-y-1">
                    <Label htmlFor={`${idPrefix}-eyebrow-${activeLangId}`}>
                        Label kecil di atas judul ({activeLangCode})
                    </Label>
                    <Input
                        id={`${idPrefix}-eyebrow-${activeLangId}`}
                        value={current.eyebrow}
                        onChange={(e) => onChange('eyebrow', e.target.value)}
                        placeholder="Kosongkan untuk teks bawaan"
                    />
                    <InputError message={eyebrowError} />
                </div>
                <div className="space-y-1">
                    <Label htmlFor={`${idPrefix}-title-${activeLangId}`}>
                        Judul bagian ({activeLangCode})
                    </Label>
                    <Input
                        id={`${idPrefix}-title-${activeLangId}`}
                        value={current.title}
                        onChange={(e) => onChange('title', e.target.value)}
                        placeholder="Kosongkan untuk judul bawaan"
                    />
                    <InputError message={titleError} />
                </div>
                <div className="space-y-1">
                    <Label htmlFor={`${idPrefix}-subtitle-${activeLangId}`}>
                        Penjelasan singkat bagian ({activeLangCode})
                    </Label>
                    <Input
                        id={`${idPrefix}-subtitle-${activeLangId}`}
                        value={current.subtitle}
                        onChange={(e) => onChange('subtitle', e.target.value)}
                        placeholder="Kosongkan untuk subjudul bawaan"
                    />
                    <InputError message={subtitleError} />
                </div>
            </div>

            <div
                data-testid={`section-heading-preview-${idPrefix}`}
                className="rounded-md border border-dashed bg-muted/30 px-3 py-2"
            >
                <p className="text-[11px] font-medium text-muted-foreground">
                    Pratinjau judul bagian ({activeLangCode}):
                </p>
                {current.eyebrow.trim() !== '' && (
                    <p className="mt-0.5 text-[11px] font-semibold tracking-wider text-primary uppercase">
                        {current.eyebrow}
                    </p>
                )}
                <p className="text-sm font-semibold">
                    {current.title.trim() !== ''
                        ? current.title
                        : `${defaultTitle} (teks bawaan)`}
                </p>
                {current.subtitle.trim() !== '' && (
                    <p className="text-xs text-muted-foreground">
                        {current.subtitle}
                    </p>
                )}
            </div>
        </div>
    );
}

function SectionHeadingCard({
    section,
    activeLangId,
    activeLangIndex,
    activeLangCode,
    languages,
    translations,
    onDirtyChange,
    onErrorLanguagesChange,
}: {
    section: SectionMeta;
    activeLangId: number;
    activeLangIndex: number;
    activeLangCode: string;
    languages: LanguageOption[];
    translations: HomepageTranslationsData;
    onDirtyChange: (key: string, dirty: boolean) => void;
    onErrorLanguagesChange: (
        key: string,
        erroredLangIds: Record<number, boolean>,
    ) => void;
}) {
    const form = useForm({
        headings: buildHeadingInitial(section.key, languages, translations),
    });
    const formErrors = form.errors as Record<string, string | undefined>;

    function updateField(field: keyof SectionHeadingFields, value: string) {
        form.setData('headings', {
            ...form.data.headings,
            [activeLangId]: {
                ...form.data.headings[activeLangId],
                [field]: value,
            },
        });
        onDirtyChange(section.key, true);
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.transform((data) => ({
            section_heading: languages.map((lang) => ({
                language_id: lang.id,
                eyebrow: data.headings[lang.id]?.eyebrow ?? '',
                title: data.headings[lang.id]?.title ?? '',
                subtitle: data.headings[lang.id]?.subtitle ?? '',
            })),
        }));
        form.patch(updateSection.url(section.key), {
            preserveScroll: true,
            onSuccess: () => {
                onDirtyChange(section.key, false);
                onErrorLanguagesChange(section.key, {});
            },
            onError: (errs) => {
                const errRecord = errs as Record<string, string | undefined>;
                const nextMap: Record<number, boolean> = {};
                languages.forEach((lang, idx) => {
                    if (hasErrorsForLanguageIndex(errRecord, idx)) {
                        nextMap[lang.id] = true;
                    }
                });
                onErrorLanguagesChange(section.key, nextMap);
            },
        });
    }

    return (
        <Card data-testid={`homepage-section-${section.key}`}>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Badge variant="outline">Bagian {section.order}</Badge>
                        <CardTitle className="text-base">
                            {section.title}
                        </CardTitle>
                        {form.isDirty && (
                            <Badge variant="secondary">Belum disimpan</Badge>
                        )}
                    </div>
                    <CardDescription>{section.summary}</CardDescription>
                </div>
                {section.manageUrl && section.manageLabel && (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={section.manageUrl}>
                            {section.manageLabel}
                        </Link>
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-3">
                    <HeadingInputs
                        idPrefix={section.key}
                        activeLangId={activeLangId}
                        activeLangIndex={activeLangIndex}
                        activeLangCode={activeLangCode}
                        defaultTitle={section.title}
                        headings={form.data.headings}
                        errors={formErrors}
                        onChange={updateField}
                    />
                    <SectionUnmappedErrors
                        errors={formErrors}
                        activeLangIndex={activeLangIndex}
                        mappedKeys={
                            activeLangIndex >= 0
                                ? [
                                      `section_heading.${activeLangIndex}.eyebrow`,
                                      `section_heading.${activeLangIndex}.title`,
                                      `section_heading.${activeLangIndex}.subtitle`,
                                  ]
                                : []
                        }
                    />
                    <div className="flex justify-end">
                        <Button
                            type="submit"
                            size="sm"
                            disabled={form.processing}
                        >
                            <Save className="size-3.5" aria-hidden="true" />
                            {form.processing
                                ? 'Menyimpan…'
                                : 'Simpan bagian ini'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

export default function HomepageManagerIndex({
    sections,
    site,
    translations,
    languages,
}: {
    sections: SectionMeta[];
    site: HomepageSiteData;
    translations: HomepageTranslationsData;
    languages: LanguageOption[];
}) {
    const [dirtySections, setDirtySections] = useState<Record<string, boolean>>(
        {},
    );
    const [childErrorLangs, setChildErrorLangs] = useState<
        Record<string, Record<number, boolean>>
    >({});
    const [activeLangId, setActiveLangId] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const langTabRefs = useRef<Record<number, HTMLButtonElement | null>>({});
    const activeLangIndex = languages.findIndex((l) => l.id === activeLangId);
    const activeLanguage =
        activeLangIndex >= 0 ? languages[activeLangIndex] : languages[0];
    const activeLangCode = activeLanguage?.code.toUpperCase() ?? 'ID';

    function markDirty(key: string, dirty: boolean) {
        setDirtySections((prev) => ({ ...prev, [key]: dirty }));
    }

    function markChildErrorLanguages(
        key: string,
        erroredLangIds: Record<number, boolean>,
    ) {
        setChildErrorLangs((prev) => ({ ...prev, [key]: erroredLangIds }));
    }

    const heroForm = useForm({
        hero_enabled: site.hero_enabled,
        hero_media_type: site.hero_media_type ?? 'image',
        hero_media_path: site.hero_media_path ?? '',
        hero_cta_link: site.hero_cta_link ?? '',
        hero_heading: { ...translations.hero_heading },
        hero_subheading: { ...translations.hero_subheading },
        hero_cta_text: { ...translations.hero_cta_text },
    });

    const tickerForm = useForm({
        announcement_ticker: { ...translations.announcement_ticker },
        marquee_text: Object.fromEntries(
            languages.map((lang) => [
                lang.id,
                (translations.marquee_items[lang.id] ?? []).join('\n'),
            ]),
        ),
    });

    const statsForm = useForm({
        stats_perkara_masuk: site.stats_perkara_masuk,
        stats_perkara_putus: site.stats_perkara_putus,
        stats_sidang_hari_ini: site.stats_sidang_hari_ini,
        stats_kunjungan: site.stats_kunjungan,
        headings: buildHeadingInitial('stats', languages, translations),
    });

    // Jangan menyuntikkan baris dummy Bahasa Indonesia ke bahasa lain yang masih kosong.
    const hoursForm = useForm({
        service_hours_note: { ...translations.service_hours_note },
        service_hours: Object.fromEntries(
            languages.map((lang) => [
                lang.id,
                (translations.service_hours[lang.id] ?? []).map((row) => ({
                    ...row,
                })),
            ]),
        ),
        headings: buildHeadingInitial('hours_agenda', languages, translations),
    });

    const ctaForm = useForm({
        direktori_putusan_url: site.direktori_putusan_url ?? '',
        direktori_putusan_title: { ...translations.direktori_putusan_title },
        direktori_putusan_description: {
            ...translations.direktori_putusan_description,
        },
        direktori_putusan_cta: { ...translations.direktori_putusan_cta },
    });

    const surveyForm = useForm({
        survey_skm: site.survey_skm,
        survey_spak: site.survey_spak,
        survey_spkp: site.survey_spkp,
        survey_respondents: site.survey_respondents,
        survey_period: site.survey_period ?? '',
        survey_url: site.survey_url ?? '',
        headings: buildHeadingInitial('survey', languages, translations),
    });

    const heroErrors = heroForm.errors as Record<string, string | undefined>;
    const tickerErrors = tickerForm.errors as Record<
        string,
        string | undefined
    >;
    const statsErrors = statsForm.errors as Record<string, string | undefined>;
    const hoursErrors = hoursForm.errors as Record<string, string | undefined>;
    const ctaErrors = ctaForm.errors as Record<string, string | undefined>;
    const surveyErrors = surveyForm.errors as Record<
        string,
        string | undefined
    >;

    const languageHasErrors: Record<number, boolean> = Object.fromEntries(
        languages.map((lang, idx) => {
            const hasTopFormError = [
                heroErrors,
                tickerErrors,
                statsErrors,
                hoursErrors,
                ctaErrors,
                surveyErrors,
            ].some((errBag) => hasErrorsForLanguageIndex(errBag, idx));
            const hasChildCardError = Object.values(childErrorLangs).some(
                (langMap) => Boolean(langMap[lang.id]),
            );

            return [lang.id, hasTopFormError || hasChildCardError];
        }),
    );

    const anyDirty =
        heroForm.isDirty ||
        tickerForm.isDirty ||
        statsForm.isDirty ||
        hoursForm.isDirty ||
        ctaForm.isDirty ||
        surveyForm.isDirty ||
        Object.values(dirtySections).some(Boolean);

    const anyProcessing =
        heroForm.processing ||
        tickerForm.processing ||
        statsForm.processing ||
        hoursForm.processing ||
        ctaForm.processing ||
        surveyForm.processing;

    const unsavedGuard = useUnsavedChangesGuard({
        isDirty: anyDirty,
        isProcessing: anyProcessing,
    });

    function handleLangTabKeyDown(
        event: KeyboardEvent<HTMLButtonElement>,
        index: number,
    ): void {
        const nextIdx = resolveRovingIndex(index, languages.length, event.key);

        if (nextIdx === null) {
            return;
        }

        event.preventDefault();
        const nextLang = languages[nextIdx];

        if (!nextLang) {
            return;
        }

        setActiveLangId(nextLang.id);
        langTabRefs.current[nextLang.id]?.focus();
    }

    function activeErrorAt(
        errors: Record<string, string | undefined>,
        prefix: string,
        suffix = 'value',
    ): string | undefined {
        if (activeLangIndex < 0) {
            return undefined;
        }

        return errors[`${prefix}.${activeLangIndex}.${suffix}`];
    }

    function firstPrefixErrorForActiveLang(
        errors: Record<string, string | undefined>,
        prefix: string,
    ): string | undefined {
        if (activeLangIndex < 0) {
            return undefined;
        }

        const targetPrefix = `${prefix}.${activeLangIndex}.`;
        const matchedKey = Object.keys(errors).find(
            (key) => key.startsWith(targetPrefix) && Boolean(errors[key]),
        );

        return matchedKey ? errors[matchedKey] : undefined;
    }

    function updateHoursRow(
        index: number,
        patch: Partial<ServiceHourRow>,
    ): void {
        const currentRows = hoursForm.data.service_hours[activeLangId] ?? [];
        hoursForm.setData('service_hours', {
            ...hoursForm.data.service_hours,
            [activeLangId]: currentRows.map((row, idx) =>
                idx === index ? { ...row, ...patch } : row,
            ),
        });
    }

    function addHoursRow(): void {
        const currentRows = hoursForm.data.service_hours[activeLangId] ?? [];

        if (currentRows.length >= MAX_SERVICE_HOUR_ROWS) {
            return;
        }

        hoursForm.setData('service_hours', {
            ...hoursForm.data.service_hours,
            [activeLangId]: [
                ...currentRows,
                { label: '', hours: '', note: null, closed: false },
            ],
        });
    }

    function removeHoursRow(index: number): void {
        const currentRows = hoursForm.data.service_hours[activeLangId] ?? [];
        hoursForm.setData('service_hours', {
            ...hoursForm.data.service_hours,
            [activeLangId]: currentRows.filter((_, idx) => idx !== index),
        });
    }

    function submitHero(e: React.FormEvent) {
        e.preventDefault();
        heroForm.transform((data) => ({
            hero_enabled: data.hero_enabled,
            hero_media_type: data.hero_media_type,
            hero_media_path: data.hero_media_path || null,
            hero_cta_link: data.hero_cta_link || null,
            hero_heading: languages.map((lang) => ({
                language_id: lang.id,
                value: data.hero_heading[lang.id] ?? '',
            })),
            hero_subheading: languages.map((lang) => ({
                language_id: lang.id,
                value: data.hero_subheading[lang.id] ?? '',
            })),
            hero_cta_text: languages.map((lang) => ({
                language_id: lang.id,
                value: data.hero_cta_text[lang.id] ?? '',
            })),
        }));
        heroForm.patch(updateSection.url('hero'), { preserveScroll: true });
    }

    function submitTicker(e: React.FormEvent) {
        e.preventDefault();
        tickerForm.transform((data) => ({
            announcement_ticker: languages.map((lang) => ({
                language_id: lang.id,
                value: data.announcement_ticker[lang.id] ?? '',
            })),
            marquee_items: languages.map((lang) => ({
                language_id: lang.id,
                items: (data.marquee_text[lang.id] ?? '')
                    .split('\n')
                    .map((line) => line.trim())
                    .filter((line) => line !== ''),
            })),
        }));
        tickerForm.patch(updateSection.url('ticker_marquee'), {
            preserveScroll: true,
        });
    }

    function submitStats(e: React.FormEvent) {
        e.preventDefault();
        statsForm.transform((data) => ({
            stats_perkara_masuk: Number(data.stats_perkara_masuk),
            stats_perkara_putus: Number(data.stats_perkara_putus),
            stats_sidang_hari_ini: Number(data.stats_sidang_hari_ini),
            stats_kunjungan: Number(data.stats_kunjungan),
            section_heading: languages.map((lang) => ({
                language_id: lang.id,
                ...data.headings[lang.id],
            })),
        }));
        statsForm.patch(updateSection.url('stats'), { preserveScroll: true });
    }

    function submitHours(e: React.FormEvent) {
        e.preventDefault();
        hoursForm.transform((data) => ({
            service_hours: languages.map((lang) => ({
                language_id: lang.id,
                rows: data.service_hours[lang.id] ?? [],
            })),
            service_hours_note: languages.map((lang) => ({
                language_id: lang.id,
                value: data.service_hours_note[lang.id] ?? '',
            })),
            section_heading: languages.map((lang) => ({
                language_id: lang.id,
                ...data.headings[lang.id],
            })),
        }));
        hoursForm.patch(updateSection.url('hours_agenda'), {
            preserveScroll: true,
        });
    }

    function submitCta(e: React.FormEvent) {
        e.preventDefault();
        ctaForm.transform((data) => ({
            direktori_putusan_url: data.direktori_putusan_url || null,
            direktori_putusan_title: languages.map((lang) => ({
                language_id: lang.id,
                value: data.direktori_putusan_title[lang.id] ?? '',
            })),
            direktori_putusan_description: languages.map((lang) => ({
                language_id: lang.id,
                value: data.direktori_putusan_description[lang.id] ?? '',
            })),
            direktori_putusan_cta: languages.map((lang) => ({
                language_id: lang.id,
                value: data.direktori_putusan_cta[lang.id] ?? '',
            })),
        }));
        ctaForm.patch(updateSection.url('cta_putusan'), {
            preserveScroll: true,
        });
    }

    function submitSurvey(e: React.FormEvent) {
        e.preventDefault();
        surveyForm.transform((data) => ({
            survey_skm: Number(data.survey_skm),
            survey_spak: Number(data.survey_spak),
            survey_spkp: Number(data.survey_spkp),
            survey_respondents: Number(data.survey_respondents),
            survey_period: data.survey_period || null,
            survey_url: data.survey_url || null,
            section_heading: languages.map((lang) => ({
                language_id: lang.id,
                ...data.headings[lang.id],
            })),
        }));
        surveyForm.patch(updateSection.url('survey'), { preserveScroll: true });
    }

    function renderSectionCard(section: SectionMeta) {
        if (section.key === 'hero') {
            const previewHeading =
                (heroForm.data.hero_heading[activeLangId] ?? '').trim() ||
                'Judul Hero Utama (menggunakan teks bawaan)';
            const previewSubheading = (
                heroForm.data.hero_subheading[activeLangId] ?? ''
            ).trim();
            const previewCta = (
                heroForm.data.hero_cta_text[activeLangId] ?? ''
            ).trim();

            return (
                <Card
                    key={section.key}
                    data-testid="homepage-section-hero"
                    className="border-primary/25"
                >
                    <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <Badge>Bagian {section.order}</Badge>
                                <CardTitle className="text-base">
                                    {section.title}
                                </CardTitle>
                                {heroForm.isDirty && (
                                    <Badge variant="secondary">
                                        Belum disimpan
                                    </Badge>
                                )}
                            </div>
                            <CardDescription>{section.summary}</CardDescription>
                        </div>
                        {section.manageUrl && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={section.manageUrl}>
                                    {section.manageLabel}
                                </Link>
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200">
                            <Info
                                className="mt-0.5 size-4 shrink-0"
                                aria-hidden="true"
                            />
                            <div>
                                <p className="font-semibold">
                                    Perbedaan Hero Global dan Slide Banner:
                                </p>
                                <p className="mt-0.5">
                                    <strong>Hero Global</strong> di bawah ini
                                    mengatur apakah area spanduk atas beranda
                                    ditampilkan serta menyediakan teks &amp;
                                    media utama cadangan. Jika Anda menambahkan
                                    minimal satu{' '}
                                    <strong>Slide Banner aktif</strong> melalui
                                    tombol <em>Kelola Slide Banner</em>, maka
                                    slide karusel tersebut yang akan tampil
                                    bergantian di area hero.
                                </p>
                            </div>
                        </div>

                        <div
                            data-testid="homepage-hero-preview"
                            className="rounded-lg border bg-muted/40 p-4"
                        >
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                    <Eye
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Ringkasan Pratinjau Hero Global (
                                    {activeLangCode})
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <Badge
                                        variant={
                                            heroForm.data.hero_enabled
                                                ? 'default'
                                                : 'outline'
                                        }
                                    >
                                        {heroForm.data.hero_enabled
                                            ? 'Ditampilkan'
                                            : 'Disembunyikan'}
                                    </Badge>
                                    <Badge variant="outline">
                                        {heroForm.data.hero_media_type ===
                                        'video'
                                            ? 'Media: Video'
                                            : 'Media: Gambar'}
                                    </Badge>
                                </div>
                            </div>
                            <p className="mb-2.5 text-[11px] text-muted-foreground">
                                Ringkasan isi &amp; media cadangan (bukan
                                pratinjau piksel penuh; Slide Banner aktif akan
                                tampil menggantikan hero global di beranda
                                publik).
                            </p>
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                {heroForm.data.hero_media_type === 'video' ? (
                                    <div
                                        data-testid="homepage-hero-video-placeholder"
                                        className="flex h-16 w-32 shrink-0 flex-col items-center justify-center rounded-md border bg-background px-2 text-center text-[11px] text-muted-foreground"
                                    >
                                        <Film
                                            className="mb-0.5 size-4"
                                            aria-hidden="true"
                                        />
                                        <span className="w-full truncate">
                                            {heroForm.data.hero_media_path ||
                                                'Video belum dipilih'}
                                        </span>
                                    </div>
                                ) : (
                                    heroForm.data.hero_media_path !== '' && (
                                        <img
                                            src={heroForm.data.hero_media_path}
                                            alt=""
                                            className="h-16 w-28 shrink-0 rounded-md border object-cover"
                                        />
                                    )
                                )}
                                <div className="min-w-0 space-y-1">
                                    <p className="text-base font-semibold">
                                        {previewHeading}
                                    </p>
                                    {previewSubheading !== '' && (
                                        <p className="text-xs text-muted-foreground">
                                            {previewSubheading}
                                        </p>
                                    )}
                                    {previewCta !== '' && (
                                        <div className="pt-1">
                                            <span className="inline-flex items-center rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                                                {previewCta}
                                            </span>
                                            {heroForm.data.hero_cta_link !==
                                                '' && (
                                                <span className="ml-2 text-[11px] text-muted-foreground">
                                                    →{' '}
                                                    {
                                                        heroForm.data
                                                            .hero_cta_link
                                                    }
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <form onSubmit={submitHero} className="space-y-4">
                            <div className="flex flex-wrap items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="hp-hero-enabled"
                                        checked={heroForm.data.hero_enabled}
                                        onCheckedChange={(checked) =>
                                            heroForm.setData(
                                                'hero_enabled',
                                                checked === true,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="hp-hero-enabled"
                                        className="font-normal"
                                    >
                                        Tampilkan area Hero di bagian paling
                                        atas beranda
                                    </Label>
                                </div>

                                <div className="flex items-center gap-2 text-sm">
                                    <Label htmlFor="hp-hero-media-type">
                                        Jenis media latar:
                                    </Label>
                                    <select
                                        id="hp-hero-media-type"
                                        value={heroForm.data.hero_media_type}
                                        onChange={(e) =>
                                            heroForm.setData(
                                                'hero_media_type',
                                                e.target.value === 'video'
                                                    ? 'video'
                                                    : 'image',
                                            )
                                        }
                                        className="rounded-md border border-input bg-background px-2.5 py-1 text-sm"
                                    >
                                        <option value="image">Gambar</option>
                                        <option value="video">Video</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-heading">
                                        Judul utama hero ({activeLangCode})
                                    </Label>
                                    <Input
                                        id="hp-hero-heading"
                                        value={
                                            heroForm.data.hero_heading[
                                                activeLangId
                                            ] ?? ''
                                        }
                                        onChange={(e) =>
                                            heroForm.setData('hero_heading', {
                                                ...heroForm.data.hero_heading,
                                                [activeLangId]: e.target.value,
                                            })
                                        }
                                    />
                                    <InputError
                                        message={activeErrorAt(
                                            heroErrors,
                                            'hero_heading',
                                        )}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-subheading">
                                        Subjudul hero ({activeLangCode})
                                    </Label>
                                    <Input
                                        id="hp-hero-subheading"
                                        value={
                                            heroForm.data.hero_subheading[
                                                activeLangId
                                            ] ?? ''
                                        }
                                        onChange={(e) =>
                                            heroForm.setData(
                                                'hero_subheading',
                                                {
                                                    ...heroForm.data
                                                        .hero_subheading,
                                                    [activeLangId]:
                                                        e.target.value,
                                                },
                                            )
                                        }
                                    />
                                    <InputError
                                        message={activeErrorAt(
                                            heroErrors,
                                            'hero_subheading',
                                        )}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-media-path">
                                        Path media latar cadangan
                                    </Label>
                                    <div className="flex gap-2">
                                        <Input
                                            id="hp-hero-media-path"
                                            value={
                                                heroForm.data.hero_media_path
                                            }
                                            onChange={(e) =>
                                                heroForm.setData(
                                                    'hero_media_path',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="/storage/..."
                                        />
                                        <MediaPicker
                                            onPick={(_id, url) => {
                                                try {
                                                    const parsed = new URL(
                                                        url,
                                                        window.location.origin,
                                                    );
                                                    heroForm.setData(
                                                        'hero_media_path',
                                                        parsed.pathname,
                                                    );
                                                } catch {
                                                    heroForm.setData(
                                                        'hero_media_path',
                                                        url,
                                                    );
                                                }
                                            }}
                                        />
                                    </div>
                                    <InputError
                                        message={
                                            heroForm.errors.hero_media_path
                                        }
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="hp-hero-cta-text">
                                            Label tombol CTA ({activeLangCode})
                                        </Label>
                                        <Input
                                            id="hp-hero-cta-text"
                                            value={
                                                heroForm.data.hero_cta_text[
                                                    activeLangId
                                                ] ?? ''
                                            }
                                            onChange={(e) =>
                                                heroForm.setData(
                                                    'hero_cta_text',
                                                    {
                                                        ...heroForm.data
                                                            .hero_cta_text,
                                                        [activeLangId]:
                                                            e.target.value,
                                                    },
                                                )
                                            }
                                        />
                                        <InputError
                                            message={activeErrorAt(
                                                heroErrors,
                                                'hero_cta_text',
                                            )}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="hp-hero-cta-link">
                                            Tautan tombol CTA
                                        </Label>
                                        <Input
                                            id="hp-hero-cta-link"
                                            value={heroForm.data.hero_cta_link}
                                            onChange={(e) =>
                                                heroForm.setData(
                                                    'hero_cta_link',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="/layanan"
                                        />
                                        <InputError
                                            message={
                                                heroForm.errors.hero_cta_link
                                            }
                                        />
                                    </div>
                                </div>
                            </div>

                            <SectionUnmappedErrors
                                errors={heroErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={[
                                    'hero_media_path',
                                    'hero_cta_link',
                                    ...(activeLangIndex >= 0
                                        ? [
                                              `hero_heading.${activeLangIndex}.value`,
                                              `hero_subheading.${activeLangIndex}.value`,
                                              `hero_cta_text.${activeLangIndex}.value`,
                                          ]
                                        : []),
                                ]}
                            />

                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={heroForm.processing}
                                    data-testid="save-homepage-hero"
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {heroForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan Hero Global'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        if (section.key === 'ticker_marquee') {
            return (
                <Card
                    key={section.key}
                    data-testid="homepage-section-ticker_marquee"
                >
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline">
                                Bagian {section.order}
                            </Badge>
                            <CardTitle className="text-base">
                                {section.title}
                            </CardTitle>
                            {tickerForm.isDirty && (
                                <Badge variant="secondary">
                                    Belum disimpan
                                </Badge>
                            )}
                        </div>
                        <CardDescription>{section.summary}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitTicker} className="space-y-3">
                            <div className="space-y-1">
                                <Label htmlFor="hp-ticker">
                                    Teks pengumuman singkat di bar paling atas (
                                    {activeLangCode})
                                </Label>
                                <Input
                                    id="hp-ticker"
                                    value={
                                        tickerForm.data.announcement_ticker[
                                            activeLangId
                                        ] ?? ''
                                    }
                                    onChange={(e) =>
                                        tickerForm.setData(
                                            'announcement_ticker',
                                            {
                                                ...tickerForm.data
                                                    .announcement_ticker,
                                                [activeLangId]: e.target.value,
                                            },
                                        )
                                    }
                                    placeholder="Mis. Hindari percaloan, gunakan layanan resmi e-Court."
                                />
                                <InputError
                                    message={activeErrorAt(
                                        tickerErrors,
                                        'announcement_ticker',
                                    )}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="hp-marquee">
                                    Daftar istilah pita layanan — satu per baris
                                    ({activeLangCode})
                                </Label>
                                <textarea
                                    id="hp-marquee"
                                    rows={3}
                                    value={
                                        tickerForm.data.marquee_text[
                                            activeLangId
                                        ] ?? ''
                                    }
                                    onChange={(e) =>
                                        tickerForm.setData('marquee_text', {
                                            ...tickerForm.data.marquee_text,
                                            [activeLangId]: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                />
                                <InputError
                                    message={firstPrefixErrorForActiveLang(
                                        tickerErrors,
                                        'marquee_items',
                                    )}
                                />
                            </div>
                            <SectionUnmappedErrors
                                errors={tickerErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={
                                    activeLangIndex >= 0
                                        ? [
                                              `announcement_ticker.${activeLangIndex}.value`,
                                              ...Object.keys(tickerErrors)
                                                  .filter(
                                                      (k) =>
                                                          k.startsWith(
                                                              `marquee_items.${activeLangIndex}.`,
                                                          ) &&
                                                          Boolean(
                                                              tickerErrors[k],
                                                          ),
                                                  )
                                                  .slice(0, 1),
                                          ]
                                        : []
                                }
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={tickerForm.processing}
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {tickerForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan bagian ini'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        if (section.key === 'stats') {
            return (
                <Card key={section.key} data-testid="homepage-section-stats">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline">
                                Bagian {section.order}
                            </Badge>
                            <CardTitle className="text-base">
                                {section.title}
                            </CardTitle>
                            {statsForm.isDirty && (
                                <Badge variant="secondary">
                                    Belum disimpan
                                </Badge>
                            )}
                        </div>
                        <CardDescription>{section.summary}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitStats} className="space-y-4">
                            <HeadingInputs
                                idPrefix="stats"
                                activeLangId={activeLangId}
                                activeLangIndex={activeLangIndex}
                                activeLangCode={activeLangCode}
                                defaultTitle={section.title}
                                headings={statsForm.data.headings}
                                errors={statsErrors}
                                onChange={(field, value) =>
                                    statsForm.setData('headings', {
                                        ...statsForm.data.headings,
                                        [activeLangId]: {
                                            ...statsForm.data.headings[
                                                activeLangId
                                            ],
                                            [field]: value,
                                        },
                                    })
                                }
                            />
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                <div className="space-y-1">
                                    <Label htmlFor="hp-stats-masuk">
                                        Perkara masuk
                                    </Label>
                                    <Input
                                        id="hp-stats-masuk"
                                        type="number"
                                        min={0}
                                        value={
                                            statsForm.data.stats_perkara_masuk
                                        }
                                        onChange={(e) =>
                                            statsForm.setData(
                                                'stats_perkara_masuk',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={
                                            statsForm.errors.stats_perkara_masuk
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-stats-putus">
                                        Perkara putus
                                    </Label>
                                    <Input
                                        id="hp-stats-putus"
                                        type="number"
                                        min={0}
                                        value={
                                            statsForm.data.stats_perkara_putus
                                        }
                                        onChange={(e) =>
                                            statsForm.setData(
                                                'stats_perkara_putus',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={
                                            statsForm.errors.stats_perkara_putus
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-stats-sidang">
                                        Sidang hari ini
                                    </Label>
                                    <Input
                                        id="hp-stats-sidang"
                                        type="number"
                                        min={0}
                                        value={
                                            statsForm.data.stats_sidang_hari_ini
                                        }
                                        onChange={(e) =>
                                            statsForm.setData(
                                                'stats_sidang_hari_ini',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={
                                            statsForm.errors
                                                .stats_sidang_hari_ini
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-stats-kunjungan">
                                        Angka kunjungan ditampilkan
                                    </Label>
                                    <Input
                                        id="hp-stats-kunjungan"
                                        type="number"
                                        min={0}
                                        value={statsForm.data.stats_kunjungan}
                                        onChange={(e) =>
                                            statsForm.setData(
                                                'stats_kunjungan',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={
                                            statsForm.errors.stats_kunjungan
                                        }
                                    />
                                </div>
                            </div>
                            <SectionUnmappedErrors
                                errors={statsErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={[
                                    'stats_perkara_masuk',
                                    'stats_perkara_putus',
                                    'stats_sidang_hari_ini',
                                    'stats_kunjungan',
                                    ...(activeLangIndex >= 0
                                        ? [
                                              `section_heading.${activeLangIndex}.eyebrow`,
                                              `section_heading.${activeLangIndex}.title`,
                                              `section_heading.${activeLangIndex}.subtitle`,
                                          ]
                                        : []),
                                ]}
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={statsForm.processing}
                                    data-testid="save-homepage-stats"
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {statsForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan Statistik'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        if (section.key === 'hours_agenda') {
            const activeHoursRows =
                hoursForm.data.service_hours[activeLangId] ?? [];

            return (
                <Card
                    key={section.key}
                    data-testid="homepage-section-hours_agenda"
                >
                    <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <Badge variant="outline">
                                    Bagian {section.order}
                                </Badge>
                                <CardTitle className="text-base">
                                    {section.title}
                                </CardTitle>
                                {hoursForm.isDirty && (
                                    <Badge variant="secondary">
                                        Belum disimpan
                                    </Badge>
                                )}
                            </div>
                            <CardDescription>{section.summary}</CardDescription>
                        </div>
                        {section.manageUrl && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={section.manageUrl}>
                                    {section.manageLabel}
                                </Link>
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitHours} className="space-y-4">
                            <HeadingInputs
                                idPrefix="hours_agenda"
                                activeLangId={activeLangId}
                                activeLangIndex={activeLangIndex}
                                activeLangCode={activeLangCode}
                                defaultTitle={section.title}
                                headings={hoursForm.data.headings}
                                errors={hoursErrors}
                                onChange={(field, value) =>
                                    hoursForm.setData('headings', {
                                        ...hoursForm.data.headings,
                                        [activeLangId]: {
                                            ...hoursForm.data.headings[
                                                activeLangId
                                            ],
                                            [field]: value,
                                        },
                                    })
                                }
                            />

                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="space-y-0.5">
                                        <Label>
                                            Jadwal jam pelayanan (
                                            {activeLangCode})
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Maksimal {MAX_SERVICE_HOUR_ROWS}{' '}
                                            baris per bahasa (
                                            {activeHoursRows.length}/
                                            {MAX_SERVICE_HOUR_ROWS})
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            activeHoursRows.length >=
                                            MAX_SERVICE_HOUR_ROWS
                                        }
                                        onClick={addHoursRow}
                                    >
                                        <Plus
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Tambah baris hari
                                    </Button>
                                </div>
                                <InputError
                                    message={
                                        activeErrorAt(
                                            hoursErrors,
                                            'service_hours',
                                            'rows',
                                        ) ?? hoursErrors.service_hours
                                    }
                                />

                                {activeHoursRows.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        Menggunakan jadwal bawaan sistem. Klik
                                        "Tambah baris hari" jika ingin mengatur
                                        jadwal khusus.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {activeHoursRows.map((row, rIdx) => {
                                            const rowPrefix =
                                                activeLangIndex >= 0
                                                    ? `service_hours.${activeLangIndex}.rows.${rIdx}`
                                                    : '';

                                            return (
                                                <div
                                                    key={rIdx}
                                                    className="space-y-1.5 rounded-md border p-2.5"
                                                >
                                                    <div className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto_auto]">
                                                        <div className="space-y-1">
                                                            <Input
                                                                value={
                                                                    row.label
                                                                }
                                                                onChange={(e) =>
                                                                    updateHoursRow(
                                                                        rIdx,
                                                                        {
                                                                            label: e
                                                                                .target
                                                                                .value,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="Hari (mis. Senin – Kamis)"
                                                                aria-label="Hari pelayanan"
                                                            />
                                                            {rowPrefix !==
                                                                '' && (
                                                                <InputError
                                                                    message={
                                                                        hoursErrors[
                                                                            `${rowPrefix}.label`
                                                                        ]
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                        <div className="space-y-1">
                                                            <Input
                                                                value={
                                                                    row.hours
                                                                }
                                                                onChange={(e) =>
                                                                    updateHoursRow(
                                                                        rIdx,
                                                                        {
                                                                            hours: e
                                                                                .target
                                                                                .value,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="Jam (mis. 08.00 – 16.30)"
                                                                aria-label="Jam operasional"
                                                            />
                                                            {rowPrefix !==
                                                                '' && (
                                                                <InputError
                                                                    message={
                                                                        hoursErrors[
                                                                            `${rowPrefix}.hours`
                                                                        ]
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                        <div className="space-y-1">
                                                            <Input
                                                                value={
                                                                    row.note ??
                                                                    ''
                                                                }
                                                                onChange={(e) =>
                                                                    updateHoursRow(
                                                                        rIdx,
                                                                        {
                                                                            note:
                                                                                e
                                                                                    .target
                                                                                    .value ||
                                                                                null,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="Catatan istirahat (opsional)"
                                                                aria-label="Catatan jam"
                                                            />
                                                            {rowPrefix !==
                                                                '' && (
                                                                <InputError
                                                                    message={
                                                                        hoursErrors[
                                                                            `${rowPrefix}.note`
                                                                        ]
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                        <label className="flex items-center gap-1.5 px-2 text-xs">
                                                            <Checkbox
                                                                checked={
                                                                    row.closed
                                                                }
                                                                onCheckedChange={(
                                                                    checked,
                                                                ) =>
                                                                    updateHoursRow(
                                                                        rIdx,
                                                                        {
                                                                            closed:
                                                                                checked ===
                                                                                true,
                                                                        },
                                                                    )
                                                                }
                                                            />
                                                            Libur
                                                        </label>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                removeHoursRow(
                                                                    rIdx,
                                                                )
                                                            }
                                                            aria-label="Hapus baris hari"
                                                        >
                                                            <Trash2
                                                                className="size-3.5"
                                                                aria-hidden="true"
                                                            />
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="hp-hours-note">
                                    Catatan tambahan jam pelayanan (
                                    {activeLangCode})
                                </Label>
                                <Input
                                    id="hp-hours-note"
                                    value={
                                        hoursForm.data.service_hours_note[
                                            activeLangId
                                        ] ?? ''
                                    }
                                    onChange={(e) =>
                                        hoursForm.setData(
                                            'service_hours_note',
                                            {
                                                ...hoursForm.data
                                                    .service_hours_note,
                                                [activeLangId]: e.target.value,
                                            },
                                        )
                                    }
                                />
                                <InputError
                                    message={activeErrorAt(
                                        hoursErrors,
                                        'service_hours_note',
                                    )}
                                />
                            </div>
                            <SectionUnmappedErrors
                                errors={hoursErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={[
                                    'service_hours',
                                    ...(activeLangIndex >= 0
                                        ? [
                                              `section_heading.${activeLangIndex}.eyebrow`,
                                              `section_heading.${activeLangIndex}.title`,
                                              `section_heading.${activeLangIndex}.subtitle`,
                                              `service_hours.${activeLangIndex}.rows`,
                                              `service_hours_note.${activeLangIndex}.value`,
                                              ...activeHoursRows.flatMap(
                                                  (_, rIdx) => [
                                                      `service_hours.${activeLangIndex}.rows.${rIdx}.label`,
                                                      `service_hours.${activeLangIndex}.rows.${rIdx}.hours`,
                                                      `service_hours.${activeLangIndex}.rows.${rIdx}.note`,
                                                  ],
                                              ),
                                          ]
                                        : []),
                                ]}
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={hoursForm.processing}
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {hoursForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan Jam Pelayanan'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        if (section.key === 'cta_putusan') {
            return (
                <Card
                    key={section.key}
                    data-testid="homepage-section-cta_putusan"
                >
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline">
                                Bagian {section.order}
                            </Badge>
                            <CardTitle className="text-base">
                                {section.title}
                            </CardTitle>
                            {ctaForm.isDirty && (
                                <Badge variant="secondary">
                                    Belum disimpan
                                </Badge>
                            )}
                        </div>
                        <CardDescription>{section.summary}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitCta} className="space-y-3">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="space-y-1">
                                    <Label htmlFor="hp-cta-title">
                                        Judul ajakan Direktori Putusan (
                                        {activeLangCode})
                                    </Label>
                                    <Input
                                        id="hp-cta-title"
                                        value={
                                            ctaForm.data
                                                .direktori_putusan_title[
                                                activeLangId
                                            ] ?? ''
                                        }
                                        onChange={(e) =>
                                            ctaForm.setData(
                                                'direktori_putusan_title',
                                                {
                                                    ...ctaForm.data
                                                        .direktori_putusan_title,
                                                    [activeLangId]:
                                                        e.target.value,
                                                },
                                            )
                                        }
                                    />
                                    <InputError
                                        message={activeErrorAt(
                                            ctaErrors,
                                            'direktori_putusan_title',
                                        )}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-cta-label">
                                        Label tombol Direktori Putusan (
                                        {activeLangCode})
                                    </Label>
                                    <Input
                                        id="hp-cta-label"
                                        value={
                                            ctaForm.data.direktori_putusan_cta[
                                                activeLangId
                                            ] ?? ''
                                        }
                                        onChange={(e) =>
                                            ctaForm.setData(
                                                'direktori_putusan_cta',
                                                {
                                                    ...ctaForm.data
                                                        .direktori_putusan_cta,
                                                    [activeLangId]:
                                                        e.target.value,
                                                },
                                            )
                                        }
                                    />
                                    <InputError
                                        message={activeErrorAt(
                                            ctaErrors,
                                            'direktori_putusan_cta',
                                        )}
                                    />
                                </div>
                                <div className="space-y-1 md:col-span-2">
                                    <Label htmlFor="hp-cta-desc">
                                        Deskripsi singkat Direktori Putusan (
                                        {activeLangCode})
                                    </Label>
                                    <Input
                                        id="hp-cta-desc"
                                        value={
                                            ctaForm.data
                                                .direktori_putusan_description[
                                                activeLangId
                                            ] ?? ''
                                        }
                                        onChange={(e) =>
                                            ctaForm.setData(
                                                'direktori_putusan_description',
                                                {
                                                    ...ctaForm.data
                                                        .direktori_putusan_description,
                                                    [activeLangId]:
                                                        e.target.value,
                                                },
                                            )
                                        }
                                    />
                                    <InputError
                                        message={activeErrorAt(
                                            ctaErrors,
                                            'direktori_putusan_description',
                                        )}
                                    />
                                </div>
                                <div className="space-y-1 md:col-span-2">
                                    <Label htmlFor="hp-cta-url">
                                        Tautan Direktori Putusan (wajib
                                        https://)
                                    </Label>
                                    <Input
                                        id="hp-cta-url"
                                        value={
                                            ctaForm.data.direktori_putusan_url
                                        }
                                        onChange={(e) =>
                                            ctaForm.setData(
                                                'direktori_putusan_url',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="https://putusan3.mahkamahagung.go.id/..."
                                    />
                                    <InputError
                                        message={
                                            ctaForm.errors.direktori_putusan_url
                                        }
                                    />
                                </div>
                            </div>
                            <SectionUnmappedErrors
                                errors={ctaErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={[
                                    'direktori_putusan_url',
                                    ...(activeLangIndex >= 0
                                        ? [
                                              `direktori_putusan_title.${activeLangIndex}.value`,
                                              `direktori_putusan_cta.${activeLangIndex}.value`,
                                              `direktori_putusan_description.${activeLangIndex}.value`,
                                          ]
                                        : []),
                                ]}
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={ctaForm.processing}
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {ctaForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan Direktori Putusan'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        if (section.key === 'survey') {
            return (
                <Card key={section.key} data-testid="homepage-section-survey">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline">
                                Bagian {section.order}
                            </Badge>
                            <CardTitle className="text-base">
                                {section.title}
                            </CardTitle>
                            {surveyForm.isDirty && (
                                <Badge variant="secondary">
                                    Belum disimpan
                                </Badge>
                            )}
                        </div>
                        <CardDescription>{section.summary}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitSurvey} className="space-y-4">
                            <HeadingInputs
                                idPrefix="survey"
                                activeLangId={activeLangId}
                                activeLangIndex={activeLangIndex}
                                activeLangCode={activeLangCode}
                                defaultTitle={section.title}
                                headings={surveyForm.data.headings}
                                errors={surveyErrors}
                                onChange={(field, value) =>
                                    surveyForm.setData('headings', {
                                        ...surveyForm.data.headings,
                                        [activeLangId]: {
                                            ...surveyForm.data.headings[
                                                activeLangId
                                            ],
                                            [field]: value,
                                        },
                                    })
                                }
                            />
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-skm">
                                        Nilai SKM (0 – 4)
                                    </Label>
                                    <Input
                                        id="hp-survey-skm"
                                        type="number"
                                        step="0.01"
                                        min={0}
                                        max={4}
                                        value={surveyForm.data.survey_skm}
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_skm',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={surveyForm.errors.survey_skm}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-spak">
                                        Nilai SPAK (0 – 100)
                                    </Label>
                                    <Input
                                        id="hp-survey-spak"
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={100}
                                        value={surveyForm.data.survey_spak}
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_spak',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={surveyForm.errors.survey_spak}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-spkp">
                                        Nilai SPKP (0 – 100)
                                    </Label>
                                    <Input
                                        id="hp-survey-spkp"
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={100}
                                        value={surveyForm.data.survey_spkp}
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_spkp',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={surveyForm.errors.survey_spkp}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-resp">
                                        Jumlah responden
                                    </Label>
                                    <Input
                                        id="hp-survey-resp"
                                        type="number"
                                        min={0}
                                        value={
                                            surveyForm.data.survey_respondents
                                        }
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_respondents',
                                                Number(e.target.value) || 0,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={
                                            surveyForm.errors.survey_respondents
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-period">
                                        Periode survei
                                    </Label>
                                    <Input
                                        id="hp-survey-period"
                                        value={surveyForm.data.survey_period}
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_period',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Mis. Triwulan IV 2026"
                                    />
                                    <InputError
                                        message={
                                            surveyForm.errors.survey_period
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-survey-url">
                                        Tautan pengisian survei (https://)
                                    </Label>
                                    <Input
                                        id="hp-survey-url"
                                        value={surveyForm.data.survey_url}
                                        onChange={(e) =>
                                            surveyForm.setData(
                                                'survey_url',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={surveyForm.errors.survey_url}
                                    />
                                </div>
                            </div>
                            <SectionUnmappedErrors
                                errors={surveyErrors}
                                activeLangIndex={activeLangIndex}
                                mappedKeys={[
                                    'survey_skm',
                                    'survey_spak',
                                    'survey_spkp',
                                    'survey_respondents',
                                    'survey_period',
                                    'survey_url',
                                    ...(activeLangIndex >= 0
                                        ? [
                                              `section_heading.${activeLangIndex}.eyebrow`,
                                              `section_heading.${activeLangIndex}.title`,
                                              `section_heading.${activeLangIndex}.subtitle`,
                                          ]
                                        : []),
                                ]}
                            />
                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={surveyForm.processing}
                                >
                                    <Save
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {surveyForm.processing
                                        ? 'Menyimpan…'
                                        : 'Simpan Survei'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            );
        }

        return (
            <SectionHeadingCard
                key={section.key}
                section={section}
                activeLangId={activeLangId}
                activeLangIndex={activeLangIndex}
                activeLangCode={activeLangCode}
                languages={languages}
                translations={translations}
                onDirtyChange={markDirty}
                onErrorLanguagesChange={markChildErrorLanguages}
            />
        );
    }

    return (
        <>
            <Head title="Kelola Beranda" />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            Kelola Beranda
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Atur seluruh bagian halaman depan website sesuai
                            urutan tampilannya dari atas ke bawah. Setiap bagian
                            disimpan secara terpisah agar aman dan tidak saling
                            menimpa.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {languages.length > 1 && (
                            <div
                                role="tablist"
                                aria-label="Bahasa teks beranda"
                                className="flex gap-1 rounded-lg border p-1"
                            >
                                {languages.map((lang, idx) => {
                                    const isSelected = activeLangId === lang.id;
                                    const hasError = Boolean(
                                        languageHasErrors[lang.id],
                                    );

                                    return (
                                        <Button
                                            key={lang.id}
                                            id={`homepage-lang-tab-btn-${lang.id}`}
                                            ref={(el) => {
                                                langTabRefs.current[lang.id] =
                                                    el;
                                            }}
                                            type="button"
                                            role="tab"
                                            size="sm"
                                            tabIndex={isSelected ? 0 : -1}
                                            aria-selected={isSelected}
                                            aria-controls="homepage-sections-panel"
                                            aria-label={
                                                hasError
                                                    ? `${lang.name} (${lang.code.toUpperCase()}) — ada isian yang perlu diperbaiki`
                                                    : `${lang.name} (${lang.code.toUpperCase()})`
                                            }
                                            data-testid={`homepage-language-tab-${lang.code}`}
                                            data-has-error={
                                                hasError ? 'true' : undefined
                                            }
                                            variant={
                                                isSelected ? 'default' : 'ghost'
                                            }
                                            onClick={() =>
                                                setActiveLangId(lang.id)
                                            }
                                            onKeyDown={(event) =>
                                                handleLangTabKeyDown(event, idx)
                                            }
                                        >
                                            {lang.name} (
                                            {lang.code.toUpperCase()})
                                            {hasError && (
                                                <span
                                                    aria-hidden="true"
                                                    data-testid={`homepage-lang-error-${lang.code}`}
                                                    className="ml-1 inline-block size-2 rounded-full bg-destructive"
                                                />
                                            )}
                                        </Button>
                                    );
                                })}
                            </div>
                        )}
                        <Button variant="outline" asChild>
                            <a
                                href="/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <ExternalLink
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Pratinjau Beranda Publik
                            </a>
                        </Button>
                    </div>
                </div>

                <div
                    id="homepage-sections-panel"
                    role="tabpanel"
                    aria-labelledby={`homepage-lang-tab-btn-${activeLangId}`}
                    className="space-y-4"
                >
                    {sections.map((section) => renderSectionCard(section))}
                </div>
            </div>

            <UnsavedChangesDialog
                open={unsavedGuard.pendingUrl !== null}
                onStay={unsavedGuard.cancelLeave}
                onLeave={unsavedGuard.confirmLeave}
            />
        </>
    );
}

HomepageManagerIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Kelola Beranda', href: homepageIndex() },
    ],
};
