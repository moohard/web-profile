/**
 * Rekonsiliasi translations snapshot autosave dengan bahasa yang aktif saat
 * ini. Bahasa baru (atau kandidat tak valid) diisi dari nilai bawaan terbaru
 * agar restore tak crash dan tak kehilangan field.
 *
 * @returns translations gabungan, atau null bila snapshot tak berbentuk objek.
 */
export function reconcileSnapshotTranslations<T>(
    snapTranslations: unknown,
    languageIds: number[],
    fresh: Record<number, T>,
    isValid: (value: unknown) => value is T,
): Record<number, T> | null {
    if (typeof snapTranslations !== 'object' || snapTranslations === null) {
        return null;
    }

    const record = snapTranslations as Record<number, unknown>;
    const merged = {} as Record<number, T>;

    for (const id of languageIds) {
        const candidate = record[id];
        merged[id] = isValid(candidate) ? candidate : fresh[id];
    }

    return merged;
}
