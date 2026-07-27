import type { LanguageOption } from '@/components/admin/language-tabs';

/**
 * Cari id bahasa pertama yang punya error validasi terjemahan.
 *
 * Backend mengirim error terjemahan dengan key `translations.{index}.{field}`
 * mengikuti posisi bahasa pada `languages` (bukan berdasarkan language_id).
 * Untuk error "bahasa default wajib diisi" key-nya generik (`translations`)
 * karena bahasa default yang kosong sudah dibuang dari payload oleh
 * `transform()` sebelum submit — kasus itu diarahkan ke bahasa default.
 *
 * Mengembalikan `undefined` bila tidak ada error terkait terjemahan, sehingga
 * tab yang sedang dibuka pengguna tidak dipindahkan tanpa alasan.
 */
export function erroredLanguageId(
    languages: LanguageOption[],
    errors: Record<string, unknown>,
): number | undefined {
    const keys = Object.keys(errors);
    const position = languages.findIndex((_, index) =>
        keys.some((key) => key.startsWith(`translations.${index}.`)),
    );

    if (position !== -1) {
        return languages[position]?.id;
    }

    return errors.translations !== undefined ? languages[0]?.id : undefined;
}
