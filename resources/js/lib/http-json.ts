export type JsonBodyResult<T> =
    { data: T; error?: undefined } | { data?: undefined; error: string };

/**
 * Urai body respons sebagai JSON dengan pesan galat bermakna. Server dapat
 * mengembalikan HTML untuk 401/419/500 — kasus itu dijelaskan spesifik
 * alih-alih jatuh ke pesan jaringan generik.
 */
export async function parseJsonBody<T>(
    response: Response,
): Promise<JsonBodyResult<T>> {
    const contentType = response.headers.get('Content-Type') ?? '';

    if (!contentType.includes('application/json')) {
        return { error: httpErrorMessage(response.status) };
    }

    let data: { message?: unknown } & Record<string, unknown>;

    try {
        data = (await response.json()) as {
            message?: unknown;
        } & Record<string, unknown>;
    } catch {
        return { error: httpErrorMessage(response.status) };
    }

    if (!response.ok) {
        const message =
            typeof data.message === 'string' && data.message !== ''
                ? data.message
                : httpErrorMessage(response.status);

        return { error: message };
    }

    return { data: data as T };
}

function httpErrorMessage(status: number): string {
    if (status === 401 || status === 419) {
        return 'Sesi berakhir. Muat ulang halaman dan masuk kembali.';
    }

    if (status === 403) {
        return 'Anda tidak punya izin untuk aksi ini.';
    }

    if (status === 404) {
        return 'Endpoint tidak ditemukan (404).';
    }

    if (status >= 500) {
        return `Server bermasalah (kode ${status}). Coba lagi nanti.`;
    }

    return `Respons tak terduga dari server (kode ${status}).`;
}
