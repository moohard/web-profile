import type { ServiceHourRow } from './types';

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
    return { label: '', hours: '', note: null };
}
