import { Head, Link, useForm } from '@inertiajs/react';
import { ExternalLink, Info, Save } from 'lucide-react';
import { useState } from 'react';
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

/**
 * Editor judul & subjudul satu bagian beranda per bahasa (dipakai bagian daftar modul).
 */
function SectionHeadingCard({
    section,
    languages,
    translations,
    onDirtyChange,
}: {
    section: SectionMeta;
    languages: LanguageOption[];
    translations: HomepageTranslationsData;
    onDirtyChange: (key: string, dirty: boolean) => void;
}) {
    const [activeLangId, setActiveLangId] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const form = useForm({
        headings: buildHeadingInitial(section.key, languages, translations),
    });

    function updateField(
        langId: number,
        field: keyof SectionHeadingFields,
        value: string,
    ) {
        const next = {
            ...form.data.headings,
            [langId]: {
                ...form.data.headings[langId],
                [field]: value,
            },
        };
        form.setData('headings', next);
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
            onSuccess: () => onDirtyChange(section.key, false),
        });
    }

    const current = form.data.headings[activeLangId] ?? {
        eyebrow: '',
        title: '',
        subtitle: '',
    };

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
                    {languages.length > 1 && (
                        <div className="flex gap-1.5">
                            {languages.map((lang) => (
                                <Button
                                    key={lang.id}
                                    type="button"
                                    size="sm"
                                    variant={
                                        activeLangId === lang.id
                                            ? 'default'
                                            : 'outline'
                                    }
                                    onClick={() => setActiveLangId(lang.id)}
                                >
                                    {lang.name} ({lang.code.toUpperCase()})
                                </Button>
                            ))}
                        </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <div className="space-y-1">
                            <Label
                                htmlFor={`${section.key}-eyebrow-${activeLangId}`}
                            >
                                Label kecil di atas judul
                            </Label>
                            <Input
                                id={`${section.key}-eyebrow-${activeLangId}`}
                                value={current.eyebrow}
                                onChange={(e) =>
                                    updateField(
                                        activeLangId,
                                        'eyebrow',
                                        e.target.value,
                                    )
                                }
                                placeholder="Kosongkan untuk teks bawaan"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label
                                htmlFor={`${section.key}-title-${activeLangId}`}
                            >
                                Judul bagian
                            </Label>
                            <Input
                                id={`${section.key}-title-${activeLangId}`}
                                value={current.title}
                                onChange={(e) =>
                                    updateField(
                                        activeLangId,
                                        'title',
                                        e.target.value,
                                    )
                                }
                                placeholder="Kosongkan untuk judul bawaan"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label
                                htmlFor={`${section.key}-subtitle-${activeLangId}`}
                            >
                                Penjelasan singkat bagian
                            </Label>
                            <Input
                                id={`${section.key}-subtitle-${activeLangId}`}
                                value={current.subtitle}
                                onChange={(e) =>
                                    updateField(
                                        activeLangId,
                                        'subtitle',
                                        e.target.value,
                                    )
                                }
                                placeholder="Kosongkan untuk subjudul bawaan"
                            />
                        </div>
                    </div>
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
    const [activeLangId, setActiveLangId] = useState<number>(
        languages[0]?.id ?? 0,
    );

    function markDirty(key: string, dirty: boolean) {
        setDirtySections((prev) => ({ ...prev, [key]: dirty }));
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

    const hoursForm = useForm({
        service_hours_note: { ...translations.service_hours_note },
        service_hours: Object.fromEntries(
            languages.map((lang) => [
                lang.id,
                translations.service_hours[lang.id]?.length
                    ? translations.service_hours[lang.id]
                    : [
                          {
                              label: 'Senin – Kamis',
                              hours: '08.00 – 16.30',
                              note: 'Istirahat 12.00–13.00',
                              closed: false,
                          },
                      ],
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
                                    ditampilkan serta menyediakan teks & gambar
                                    utama cadangan. Jika Anda menambahkan
                                    minimal satu{' '}
                                    <strong>Slide Banner aktif</strong> melalui
                                    tombol <em>Kelola Slide Banner</em>, maka
                                    slide karusel tersebut yang akan tampil
                                    bergantian di area hero.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={submitHero} className="space-y-4">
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
                                    Tampilkan area Hero di bagian paling atas
                                    beranda
                                </Label>
                            </div>

                            {languages.length > 1 && (
                                <div className="flex gap-1.5">
                                    {languages.map((lang) => (
                                        <Button
                                            key={lang.id}
                                            type="button"
                                            size="sm"
                                            variant={
                                                activeLangId === lang.id
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            onClick={() =>
                                                setActiveLangId(lang.id)
                                            }
                                        >
                                            {lang.name} (
                                            {lang.code.toUpperCase()})
                                        </Button>
                                    ))}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-heading">
                                        Judul utama hero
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
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-subheading">
                                        Subjudul hero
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
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="hp-hero-media-path">
                                        Gambar latar cadangan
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
                                            Label tombol CTA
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
                                    Teks pengumuman singkat di bar paling atas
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
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="hp-marquee">
                                    Daftar istilah pita layanan (satu layanan
                                    per baris)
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
                            </div>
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
                        <form onSubmit={submitStats} className="space-y-3">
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
                                </div>
                            </div>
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
                        <form onSubmit={submitHours} className="space-y-3">
                            <div className="space-y-1">
                                <Label htmlFor="hp-hours-note">
                                    Catatan jam pelayanan (mis. ketentuan hari
                                    libur nasional)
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
                            </div>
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
                                        Judul ajakan Direktori Putusan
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
                                </div>
                                <div className="space-y-1">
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
                        <form onSubmit={submitSurvey} className="space-y-3">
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
                languages={languages}
                translations={translations}
                onDirtyChange={markDirty}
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
                    <Button variant="outline" asChild>
                        <a href="/" target="_blank" rel="noopener noreferrer">
                            <ExternalLink
                                className="size-4"
                                aria-hidden="true"
                            />
                            Pratinjau Beranda Publik
                        </a>
                    </Button>
                </div>

                <div className="space-y-4">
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
