import type { LanguageOption } from '@/components/admin/language-tabs';

/**
 * Cari error field spesifik (`translations.{submittedIndex}.{field}`) untuk satu
 * bahasa berdasarkan urutan `submittedLanguageIds` yang benar-benar disubmit
 * pada request terakhir — BUKAN berdasarkan posisi statis `languages`, karena
 * bahasa opsional yang kosong difilter sebelum submit.
 */
export function translationFieldError(
    submittedLanguageIds: readonly number[],
    errors: Record<string, string | undefined>,
    languageId: number,
    field: string,
): string | undefined {
    const submittedIndex = submittedLanguageIds.indexOf(languageId);

    if (submittedIndex === -1) {
        return undefined;
    }

    return errors[`translations.${submittedIndex}.${field}`];
}

/**
 * Bangun peta `languageId => pesan error pertama` untuk badge `<LanguageTabs>`.
 *
 * - Setiap bahasa di `submittedLanguageIds` memetakan key `translations.{idx}.*`
 *   pada indeks payload aktualnya (`idx`), sehingga bahasa opsional yang
 *   dilewati tidak pernah tertukar indeksnya dengan bahasa sesudahnya.
 * - Bila bahasa default (`languages[0]`) tidak ikut terkirim (kosong) dan
 *   backend mengembalikan error tingkat-koleksi `errors.translations`
 *   (mis. "Bahasa default wajib diisi"), bahasa default juga ditandai error.
 */
export function buildLanguageTabErrors(
    languages: readonly LanguageOption[],
    submittedLanguageIds: readonly number[],
    errors: Record<string, string | undefined>,
): Record<number, string | undefined> {
    const result: Record<number, string | undefined> = {};
    const keys = Object.keys(errors);

    for (const lang of languages) {
        const submittedIndex = submittedLanguageIds.indexOf(lang.id);

        if (submittedIndex === -1) {
            result[lang.id] = undefined;

            continue;
        }

        const prefix = `translations.${submittedIndex}.`;
        const matchedKey = keys.find(
            (key) => key.startsWith(prefix) && Boolean(errors[key]),
        );
        result[lang.id] = matchedKey ? errors[matchedKey] : undefined;
    }

    const defaultLangId = languages[0]?.id;

    if (
        defaultLangId !== undefined &&
        !submittedLanguageIds.includes(defaultLangId) &&
        Boolean(errors.translations)
    ) {
        result[defaultLangId] = errors.translations;
    }

    return result;
}

/**
 * Cari id bahasa pertama (mengikuti urutan `languages` di UI) yang memiliki
 * error validasi terjemahan untuk auto-select tab saat `onError`.
 *
 * Menerima `submittedLanguageIds` (urutan padat bahasa yang benar-benar
 * dikirim di payload request tersebut) agar error `translations.{idx}.*`
 * tidak melenceng saat ada bahasa opsional yang kosong/dilewati.
 */
export function erroredLanguageId(
    languages: readonly LanguageOption[],
    errors: Record<string, unknown>,
    submittedLanguageIds?: readonly number[],
): number | undefined {
    const effectiveSubmittedIds =
        submittedLanguageIds ?? languages.map((lang) => lang.id);

    const normalizedErrors: Record<string, string | undefined> = {};

    for (const [key, value] of Object.entries(errors)) {
        if (typeof value === 'string' && value !== '') {
            normalizedErrors[key] = value;
        } else if (Array.isArray(value) && typeof value[0] === 'string') {
            normalizedErrors[key] = value[0];
        } else if (value !== undefined && value !== null) {
            normalizedErrors[key] = String(value);
        }
    }

    const tabErrors = buildLanguageTabErrors(
        languages,
        effectiveSubmittedIds,
        normalizedErrors,
    );

    for (const lang of languages) {
        if (tabErrors[lang.id] !== undefined) {
            return lang.id;
        }
    }

    return normalizedErrors.translations !== undefined
        ? languages[0]?.id
        : undefined;
}
