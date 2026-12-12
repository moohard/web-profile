import { describe, expect, it } from 'vitest';
import { parseJsonBody } from './http-json';

function htmlResponse(status: number): Response {
    return new Response('<html></html>', {
        status,
        headers: { 'Content-Type': 'text/html' },
    });
}

function jsonResponse(payload: unknown, status = 200): Response {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

describe('parseJsonBody', () => {
    it('mengembalikan data untuk respons JSON 200', async () => {
        const result = await parseJsonBody<{ a: number }>(
            jsonResponse({ a: 1 }),
        );

        expect(result).toEqual({ data: { a: 1 } });
    });

    it('memakai pesan server untuk respons JSON gagal', async () => {
        const result = await parseJsonBody(
            jsonResponse({ message: 'Validasi gagal.' }, 422),
        );

        expect(result).toEqual({ error: 'Validasi gagal.' });
    });

    it('menjelaskan sesi berakhir untuk 401/419 berformat HTML', async () => {
        for (const status of [401, 419]) {
            const result = await parseJsonBody(htmlResponse(status));

            expect(result.error ?? '').toMatch(/sesi/i);
        }
    });

    it('menjelaskan galat server untuk 500 berformat HTML', async () => {
        const result = await parseJsonBody(htmlResponse(500));

        expect(result.error ?? '').toMatch(/500/);
    });

    it('menolak body non-JSON walau status 200', async () => {
        const result = await parseJsonBody<{ a: number }>(
            new Response('bukan json', {
                status: 200,
                headers: { 'Content-Type': 'text/html' },
            }),
        );

        expect(result.error ?? '').toMatch(/tak terduga/i);
    });
});
