import { describe, expect, it } from 'vitest';
import {
    buildLanguageTabErrors,
    erroredLanguageId,
    translationFieldError,
} from './translation-errors';

const threeLanguages = [
    { id: 1, code: 'id', name: 'Bahasa Indonesia' },
    { id: 2, code: 'en', name: 'English' },
    { id: 3, code: 'ar', name: 'Arabic' },
];

describe('translation-errors dengan bahasa opsional yang dilewati (sparse payload)', () => {
    it('memetakan translations.{idx}.* berdasarkan urutan language_id yang disubmit, bukan indeks languages lengkap', () => {
        // ID (id=1) valid, EN (id=2) kosong/dilewati, AR (id=3) judul >255 karakter.
        // Payload request hanya mengirim [id=1, id=3], sehingga AR berada di indeks 1.
        const submittedLanguageIds = [1, 3];
        const errors = {
            'translations.1.title':
                'Judul Bahasa Arab tidak boleh lebih dari 255 karakter.',
        };

        const tabErrors = buildLanguageTabErrors(
            threeLanguages,
            submittedLanguageIds,
            errors,
        );

        expect(tabErrors[1]).toBeUndefined();
        expect(tabErrors[2]).toBeUndefined();
        expect(tabErrors[3]).toBe(
            'Judul Bahasa Arab tidak boleh lebih dari 255 karakter.',
        );

        expect(
            translationFieldError(submittedLanguageIds, errors, 1, 'title'),
        ).toBeUndefined();
        expect(
            translationFieldError(submittedLanguageIds, errors, 2, 'title'),
        ).toBeUndefined();
        expect(
            translationFieldError(submittedLanguageIds, errors, 3, 'title'),
        ).toBe('Judul Bahasa Arab tidak boleh lebih dari 255 karakter.');

        expect(
            erroredLanguageId(threeLanguages, errors, submittedLanguageIds),
        ).toBe(3);
    });

    it('menangani bahasa default kosong sekaligus bahasa opsional invalid tanpa mencuri error milik bahasa opsional', () => {
        // ID (default, id=1) kosong, EN (id=2) kosong, AR (id=3) invalid.
        // Payload hanya mengirim [id=3] di indeks 0; backend mengembalikan
        // `translations` (default wajib) DAN `translations.0.title` (milik AR).
        const submittedLanguageIds = [3];
        const errors = {
            translations: 'Bahasa default wajib diisi (judul).',
            'translations.0.title': 'Judul Bahasa Arab terlalu panjang.',
        };

        const tabErrors = buildLanguageTabErrors(
            threeLanguages,
            submittedLanguageIds,
            errors,
        );

        // Badge tampil pada ID (default kosong) dan AR (judul invalid), tetapi TIDAK pada EN.
        expect(tabErrors[1]).toBe('Bahasa default wajib diisi (judul).');
        expect(tabErrors[2]).toBeUndefined();
        expect(tabErrors[3]).toBe('Judul Bahasa Arab terlalu panjang.');

        // Field title pada ID tidak boleh menampilkan error `translations.0.title` milik AR.
        expect(
            translationFieldError(submittedLanguageIds, errors, 1, 'title'),
        ).toBeUndefined();
        expect(
            translationFieldError(submittedLanguageIds, errors, 3, 'title'),
        ).toBe('Judul Bahasa Arab terlalu panjang.');

        // Auto-select mengarah ke bahasa bermasalah pertama (ID default yang wajib diisi).
        expect(
            erroredLanguageId(threeLanguages, errors, submittedLanguageIds),
        ).toBe(1);
    });

    it('mengarahkan ke bahasa opsional yang invalid pada 2 bahasa bila hanya error field bahasa ke-2 yang dikembalikan', () => {
        const twoLanguages = [
            { id: 1, code: 'id', name: 'Bahasa Indonesia' },
            { id: 2, code: 'en', name: 'English' },
        ];
        // Simulasi bahasa pertama dilewati dan hanya bahasa kedua dikirim di indeks 0.
        const submittedLanguageIds = [2];
        const errors = {
            'translations.0.slug': 'Slug sudah digunakan.',
        };

        expect(
            erroredLanguageId(twoLanguages, errors, submittedLanguageIds),
        ).toBe(2);
        expect(
            translationFieldError(submittedLanguageIds, errors, 1, 'slug'),
        ).toBeUndefined();
        expect(
            translationFieldError(submittedLanguageIds, errors, 2, 'slug'),
        ).toBe('Slug sudah digunakan.');
    });
});
