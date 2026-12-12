import type { LanguageOption } from '@/components/admin/language-tabs';
import { SECTION_TEXT_ORDER } from './constants';
import type {
    HomepageTranslations,
    LocaleScalarMap,
    LocaleSectionTextsMap,
    LocaleServiceHoursMap,
    SectionTextRow,
    ServiceHourRow,
    SiteSettingsForm,
} from './types';

/** Mengubah URL absolut hasil MediaPicker menjadi path relatif situs. */
export function mediaPathFromUrl(url: string): string {
    try {
        return new URL(url, window.location.origin).pathname;
    } catch {
        return url;
    }
}

/** Membaca input number sebagai bilangan bulat non-negatif; nilai tidak valid menjadi 0. */
export function nonNegativeInteger(value: string): number {
    const parsedValue = Number.parseInt(value, 10);

    return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : 0;
}

/** Membaca input number sebagai bilangan desimal non-negatif; nilai tidak valid menjadi 0. */
export function nonNegativeNumber(value: string): number {
    const parsedValue = Number.parseFloat(value);

    return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : 0;
}

/** Baris jadwal pelayanan kosong untuk repeater. */
export function emptyServiceHour(): ServiceHourRow {
    return { label: '', hours: '', note: null, closed: false };
}

/** Memetakan error validasi scalar per bahasa (`field.{index}.value`). */
export function localeScalarErrors(
    languages: LanguageOption[],
    errors: Record<string, string | undefined>,
    field: string,
): Record<number, string | undefined> {
    const mapped: Record<number, string | undefined> = {};

    languages.forEach((language, index) => {
        mapped[language.id] = errors[`${field}.${index}.value`];
    });

    return mapped;
}

/** Inisialisasi map teks section beranda per bahasa dari props translations. */
export function buildLocaleSectionTextsMap(
    languages: LanguageOption[],
    source: LocaleSectionTextsMap,
): LocaleSectionTextsMap {
    return Object.fromEntries(
        languages.map((language) => [
            language.id,
            SECTION_TEXT_ORDER.map((key) => {
                const existing = source[language.id]?.find(
                    (row) => row.key === key,
                );

                return {
                    key,
                    eyebrow: existing?.eyebrow ?? '',
                    title: existing?.title ?? '',
                    subtitle: existing?.subtitle ?? '',
                };
            }),
        ]),
    );
}

/** Inisialisasi jadwal pelayanan per bahasa; minimal satu baris kosong. */
export function buildLocaleServiceHoursMap(
    languages: LanguageOption[],
    source: LocaleServiceHoursMap,
): LocaleServiceHoursMap {
    return Object.fromEntries(
        languages.map((language) => [
            language.id,
            (source[language.id]?.length ?? 0) > 0
                ? source[language.id].map((row) => ({
                      label: row.label ?? '',
                      hours: row.hours ?? '',
                      note: row.note ?? null,
                      closed: row.closed ?? false,
                  }))
                : [emptyServiceHour()],
        ]),
    );
}

/** Mengubah state form per-bahasa menjadi payload array yang diterima backend. */
export function transformHomepageTranslationsPayload(
    data: SiteSettingsForm,
    languages: LanguageOption[],
): Record<string, unknown> {
    const scalar = (values: LocaleScalarMap) =>
        languages.map((language) => ({
            language_id: language.id,
            value: values[language.id] ?? '',
        }));

    return {
        hero_heading: scalar(data.hero_heading),
        hero_subheading: scalar(data.hero_subheading),
        hero_cta_text: scalar(data.hero_cta_text),
        announcement_ticker: scalar(data.announcement_ticker),
        service_hours_note: scalar(data.service_hours_note),
        direktori_putusan_title: scalar(data.direktori_putusan_title),
        direktori_putusan_description: scalar(
            data.direktori_putusan_description,
        ),
        direktori_putusan_cta: scalar(data.direktori_putusan_cta),
        footer_cta_eyebrow: scalar(data.footer_cta_eyebrow),
        footer_cta_title: scalar(data.footer_cta_title),
        footer_cta_subtitle: scalar(data.footer_cta_subtitle),
        footer_cta_ecourt: scalar(data.footer_cta_ecourt),
        footer_cta_complaint: scalar(data.footer_cta_complaint),
        marquee_items: languages.map((language) => ({
            language_id: language.id,
            items: data.marquee_items[language.id] ?? [],
        })),
        service_hours: languages.map((language) => ({
            language_id: language.id,
            rows: data.service_hours[language.id] ?? [],
        })),
        homepage_section_texts: languages.map((language) => ({
            language_id: language.id,
            rows: data.homepage_section_texts[language.id] ?? [],
        })),
    };
}

/** Normalisasi props translations agar setiap bahasa punya entri map. */
export function normalizeHomepageTranslations(
    languages: LanguageOption[],
    translations: HomepageTranslations,
): HomepageTranslations {
    const fillScalar = (source: LocaleScalarMap): LocaleScalarMap =>
        Object.fromEntries(
            languages.map((language) => [
                language.id,
                source[language.id] ?? '',
            ]),
        );

    const fillMarquee = (
        source: Record<number, string[]>,
    ): Record<number, string[]> =>
        Object.fromEntries(
            languages.map((language) => [
                language.id,
                source[language.id] ?? [],
            ]),
        );

    return {
        hero_heading: fillScalar(translations.hero_heading),
        hero_subheading: fillScalar(translations.hero_subheading),
        hero_cta_text: fillScalar(translations.hero_cta_text),
        announcement_ticker: fillScalar(translations.announcement_ticker),
        service_hours_note: fillScalar(translations.service_hours_note),
        marquee_items: fillMarquee(translations.marquee_items),
        service_hours: buildLocaleServiceHoursMap(
            languages,
            translations.service_hours,
        ),
        homepage_section_texts: buildLocaleSectionTextsMap(
            languages,
            translations.homepage_section_texts,
        ),
        direktori_putusan_title: fillScalar(
            translations.direktori_putusan_title,
        ),
        direktori_putusan_description: fillScalar(
            translations.direktori_putusan_description,
        ),
        direktori_putusan_cta: fillScalar(translations.direktori_putusan_cta),
        footer_cta_eyebrow: fillScalar(translations.footer_cta_eyebrow),
        footer_cta_title: fillScalar(translations.footer_cta_title),
        footer_cta_subtitle: fillScalar(translations.footer_cta_subtitle),
        footer_cta_ecourt: fillScalar(translations.footer_cta_ecourt),
        footer_cta_complaint: fillScalar(translations.footer_cta_complaint),
    };
}

/** Mengganti satu baris section pada bahasa tertentu. */
export function patchSectionTextRow(
    rows: SectionTextRow[],
    index: number,
    patch: Partial<SectionTextRow>,
): SectionTextRow[] {
    return rows.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
    );
}
