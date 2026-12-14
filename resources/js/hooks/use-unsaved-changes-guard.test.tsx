import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

type BeforeListener = (event: {
    detail: {
        visit: {
            url: URL;
            method: string;
            prefetch?: boolean;
        };
    };
    preventDefault: () => void;
}) => boolean | void;

const listeners: { before: BeforeListener[] } = { before: [] };
const visitSpy = vi.fn();

vi.mock('@inertiajs/react', () => ({
    router: {
        on: (event: string, cb: BeforeListener) => {
            if (event === 'before') {
                listeners.before.push(cb);
            }

            return () => {
                listeners.before = listeners.before.filter(
                    (item) => item !== cb,
                );
            };
        },
        visit: (...args: unknown[]) => visitSpy(...args),
    },
}));

function triggerBeforeVisit(
    url: string,
    method = 'get',
    prefetch = false,
): { prevented: boolean; results: (boolean | void)[] } {
    let prevented = false;
    const event = {
        detail: {
            visit: {
                url: new URL(url, 'http://localhost'),
                method,
                prefetch,
            },
        },
        preventDefault: () => {
            prevented = true;
        },
    };

    let results: (boolean | void)[] = [];
    act(() => {
        results = listeners.before.map((cb) => cb(event));
    });

    return { prevented, results };
}

describe('useUnsavedChangesGuard', () => {
    beforeEach(() => {
        listeners.before = [];
        visitSpy.mockReset();
        window.history.replaceState({}, '', '/admin/posts/1/edit');
    });

    it('mencegat navigasi GET lintas halaman saat dirty, langsung mem-flush autosave, dan membuka dialog konfirmasi', () => {
        const onBeforeLeave = vi.fn();
        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        const outcome = triggerBeforeVisit('http://localhost/admin/media');

        expect(outcome.prevented).toBe(true);
        expect(outcome.results).toContain(false);
        expect(onBeforeLeave).toHaveBeenCalledTimes(1);
        expect(result.current.pendingUrl).toBe('http://localhost/admin/media');

        // Batal keluar → tetap di halaman editor.
        act(() => {
            result.current.cancelLeave();
        });
        expect(result.current.pendingUrl).toBeNull();
        expect(visitSpy).not.toHaveBeenCalled();
    });

    it('melanjutkan navigasi ketika pengguna mengonfirmasi keluar tanpa terjebak pencegatan ulang', () => {
        const onBeforeLeave = vi.fn();
        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        triggerBeforeVisit('http://localhost/admin');
        expect(result.current.pendingUrl).toBe('http://localhost/admin');

        act(() => {
            result.current.confirmLeave();
        });

        expect(result.current.pendingUrl).toBeNull();
        expect(visitSpy).toHaveBeenCalledWith(
            'http://localhost/admin',
            expect.objectContaining({ onFinish: expect.any(Function) }),
        );

        // Saat router.visit berjalan dengan bypass aktif, visit tidak dicegat lagi.
        const secondOutcome = triggerBeforeVisit('http://localhost/admin');
        expect(secondOutcome.prevented).toBe(false);

        // Begitu visit selesai (onFinish), bypass di-reset sehingga komponen yang di-reuse tetap terlindungi.
        const visitOptions = visitSpy.mock.calls[0]?.[1] as
            { onFinish?: () => void } | undefined;
        act(() => {
            visitOptions?.onFinish?.();
        });

        const afterFinishOutcome = triggerBeforeVisit(
            'http://localhost/admin/media',
        );
        expect(afterFinishOutcome.prevented).toBe(true);
    });

    it('tidak mencegat prefetch hover, submit POST/PUT, logout, atau form yang bersih', () => {
        const onBeforeLeave = vi.fn();
        renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        expect(
            triggerBeforeVisit('http://localhost/admin', 'get', true).prevented,
        ).toBe(false);
        expect(
            triggerBeforeVisit('http://localhost/admin/posts/1', 'put')
                .prevented,
        ).toBe(false);
        expect(
            triggerBeforeVisit('http://localhost/logout', 'post').prevented,
        ).toBe(false);
        expect(onBeforeLeave).not.toHaveBeenCalled();
    });

    it('memasang peringatan beforeunload dan mem-flush saat tab ditutup dalam kondisi dirty', () => {
        const onBeforeLeave = vi.fn();
        const { rerender } = renderHook(
            ({ isDirty }: { isDirty: boolean }) =>
                useUnsavedChangesGuard({
                    isDirty,
                    isProcessing: false,
                    onBeforeLeave,
                }),
            { initialProps: { isDirty: true } },
        );

        const dirtyEvent = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(dirtyEvent);

        expect(dirtyEvent.defaultPrevented).toBe(true);
        expect(onBeforeLeave).toHaveBeenCalledTimes(1);

        rerender({ isDirty: false });
        const cleanEvent = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(cleanEvent);

        expect(cleanEvent.defaultPrevented).toBe(false);
    });

    it('tetap mencegat navigasi saat submit berjalan agar tidak keluar diam-diam', () => {
        const onBeforeLeave = vi.fn();
        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: true,
                onBeforeLeave,
            }),
        );

        // Navigasi GET pengguna dicegat dan dialog dibuka; status
        // processing diteruskan agar dialog memperingatkan hasil simpan
        // yang belum diketahui.
        const outcome = triggerBeforeVisit('http://localhost/admin/media');
        expect(outcome.prevented).toBe(true);
        expect(result.current.pendingUrl).toBe('http://localhost/admin/media');
        expect(result.current.isProcessing).toBe(true);
        expect(onBeforeLeave).toHaveBeenCalledTimes(1);

        // Submit itu sendiri (non-GET) dan redirect-nya tetap lolos.
        act(() => {
            result.current.cancelLeave();
        });
        expect(
            triggerBeforeVisit('http://localhost/admin/posts/1', 'put')
                .prevented,
        ).toBe(false);

        // beforeunload juga tetap memperingatkan selama processing.
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
    });

    it('menahan navigasi dan meminta konfirmasi risiko bila flush awal aman tetapi flush konfirmasi final gagal atau skipped, tanpa loop setelah dikonfirmasi', () => {
        const onBeforeLeave = vi
            .fn()
            .mockReturnValueOnce({
                status: 'verified',
                savedAt: 1_000,
                fingerprint: '{"judul":"aman"}',
            })
            .mockReturnValueOnce({
                status: 'failed',
                reason: 'storage-error',
                fingerprint: '{"judul":"aman"}',
            })
            .mockReturnValueOnce({
                status: 'failed',
                reason: 'storage-error',
                fingerprint: '{"judul":"aman"}',
            });

        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        triggerBeforeVisit('http://localhost/admin');
        expect(result.current.pendingUrl).toBe('http://localhost/admin');
        expect(onBeforeLeave).toHaveBeenCalledTimes(1);

        // Klik pertama saat dialog masih mengklaim aman, tetapi flush final gagal:
        // navigasi wajib ditahan agar dialog beralih ke konfirmasi risiko.
        act(() => {
            result.current.confirmLeave();
        });

        expect(onBeforeLeave).toHaveBeenCalledTimes(2);
        expect(visitSpy).not.toHaveBeenCalled();
        expect(result.current.pendingUrl).toBe('http://localhost/admin');

        // Klik kedua setelah pengguna melihat peringatan risiko kehilangan data:
        // tidak boleh membuat loop dialog walau storage masih gagal.
        act(() => {
            result.current.confirmLeave();
        });

        expect(onBeforeLeave).toHaveBeenCalledTimes(3);
        expect(result.current.pendingUrl).toBeNull();
        expect(visitSpy).toHaveBeenCalledTimes(1);
        expect(visitSpy).toHaveBeenCalledWith(
            'http://localhost/admin',
            expect.objectContaining({ onFinish: expect.any(Function) }),
        );
    });

    it('menahan navigasi saat flush awal aman lalu flush final skipped karena logout lintas tab', () => {
        const onBeforeLeave = vi
            .fn()
            .mockReturnValueOnce({
                status: 'already-current',
                savedAt: 1_000,
                fingerprint: '{"judul":"aman"}',
            })
            .mockReturnValueOnce({
                status: 'skipped',
                reason: 'logged-out',
                fingerprint: '{"judul":"aman"}',
            });

        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        triggerBeforeVisit('http://localhost/admin/media');

        act(() => {
            result.current.confirmLeave();
        });

        expect(visitSpy).not.toHaveBeenCalled();
        expect(result.current.pendingUrl).toBe('http://localhost/admin/media');
    });

    it('langsung keluar tanpa loop bila flush pertama sudah gagal sejak dialog pertama dibuka', () => {
        const onBeforeLeave = vi.fn().mockReturnValue({
            status: 'failed',
            reason: 'storage-error',
            fingerprint: '{"judul":"gagal"}',
        });

        const { result } = renderHook(() =>
            useUnsavedChangesGuard({
                isDirty: true,
                isProcessing: false,
                onBeforeLeave,
            }),
        );

        triggerBeforeVisit('http://localhost/admin');
        expect(result.current.pendingUrl).toBe('http://localhost/admin');

        act(() => {
            result.current.confirmLeave();
        });

        expect(result.current.pendingUrl).toBeNull();
        expect(visitSpy).toHaveBeenCalledTimes(1);
    });
});
