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

/**
 * Ambil token dasar lock_version dari snapshot autosave. 0 adalah nilai
 * valid; hilang/tak valid berarti tak diketahui (null) — form edit dengan
 * token null akan ditolak backend sampai rebase/buang eksplisit, bukan
 * diam-diam memakai token sesi terbaru.
 */
export function resolveSnapshotLockVersion(value: unknown): number | null {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        return null;
    }

    return value;
}
