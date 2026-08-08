import { Accessibility, Contrast, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'a11y-prefs';
const SCALES = [100, 112.5, 125];

type Prefs = { scale: number; contrast: boolean };

function readPrefs(): Prefs {
    if (typeof window === 'undefined') {
        return { scale: 100, contrast: false };
    }

    try {
        const stored = JSON.parse(
            window.localStorage.getItem(STORAGE_KEY) ?? 'null',
        ) as Prefs | null;

        if (stored && SCALES.includes(stored.scale)) {
            return { scale: stored.scale, contrast: Boolean(stored.contrast) };
        }
    } catch {
        // abaikan localStorage rusak
    }

    return { scale: 100, contrast: false };
}

function applyPrefs(prefs: Prefs) {
    const root = document.documentElement;
    root.style.fontSize = prefs.scale === 100 ? '' : `${prefs.scale}%`;
    root.classList.toggle('hc', prefs.contrast);
}

/**
 * Mode aksesibilitas situs publik: perbesar teks (3 tingkat, berbasis rem)
 * dan kontras tinggi (class `hc` pada <html>). Preferensi disimpan di
 * localStorage dan diterapkan sebelum paint oleh inline script app.blade.php.
 */
export function AccessibilityToolbar() {
    const [open, setOpen] = useState(false);
    const [prefs, setPrefs] = useState<Prefs>(readPrefs);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const wasOpenRef = useRef(false);

    useEffect(() => {
        applyPrefs(prefs);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    }, [prefs]);

    useEffect(() => {
        if (!open) {
            return;
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        const firstControl = panelRef.current?.querySelector<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled)',
        );
        firstControl?.focus();
        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open]);

    useEffect(() => {
        if (wasOpenRef.current && !open) {
            triggerRef.current?.focus();
        }

        wasOpenRef.current = open;
    }, [open]);

    const scaleIndex = SCALES.indexOf(prefs.scale);

    function setScaleIndex(index: number) {
        const clamped = Math.min(Math.max(index, 0), SCALES.length - 1);
        setPrefs((current) => ({ ...current, scale: SCALES[clamped] }));
    }

    return (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-50">
            {open && (
                <div
                    ref={panelRef}
                    id="accessibility-panel"
                    role="dialog"
                    aria-label="Pengaturan aksesibilitas"
                    data-testid="accessibility-panel"
                    className="mb-3 w-64 rounded-xl border border-border bg-card p-4 shadow-xl"
                >
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">Aksesibilitas</p>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Tutup panel aksesibilitas"
                            data-testid="a11y-close"
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="mt-4 space-y-4 text-sm">
                        <div>
                            <p
                                id="a11y-text-size-label"
                                className="mb-2 font-medium"
                            >
                                Ukuran teks
                            </p>
                            <div
                                role="group"
                                aria-labelledby="a11y-text-size-label"
                                className="flex items-center gap-2"
                            >
                                <button
                                    type="button"
                                    onClick={() =>
                                        setScaleIndex(scaleIndex - 1)
                                    }
                                    disabled={scaleIndex <= 0}
                                    aria-label="Perkecil teks"
                                    data-testid="a11y-text-decrease"
                                    className="flex h-9 w-9 items-center justify-center rounded-md border border-border font-semibold hover:bg-muted disabled:opacity-40"
                                >
                                    A−
                                </button>
                                <span
                                    aria-live="polite"
                                    className="min-w-14 text-center text-muted-foreground tabular-nums"
                                >
                                    {prefs.scale}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setScaleIndex(scaleIndex + 1)
                                    }
                                    disabled={scaleIndex >= SCALES.length - 1}
                                    aria-label="Perbesar teks"
                                    data-testid="a11y-text-increase"
                                    className="flex h-9 w-9 items-center justify-center rounded-md border border-border font-semibold hover:bg-muted disabled:opacity-40"
                                >
                                    A+
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                setPrefs((current) => ({
                                    ...current,
                                    contrast: !current.contrast,
                                }))
                            }
                            aria-pressed={prefs.contrast}
                            data-testid="a11y-contrast-toggle"
                            className={`flex w-full items-center justify-between rounded-md border px-3 py-2 font-medium transition-colors ${
                                prefs.contrast
                                    ? 'border-foreground bg-foreground text-background'
                                    : 'border-border hover:bg-muted'
                            }`}
                        >
                            <span className="flex items-center gap-2">
                                <Contrast
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Kontras tinggi
                            </span>
                            <span className="text-xs">
                                {prefs.contrast ? 'Aktif' : 'Nonaktif'}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                setPrefs({ scale: 100, contrast: false })
                            }
                            data-testid="a11y-reset"
                            className="flex w-full items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <RotateCcw className="size-4" aria-hidden="true" />
                            Atur ulang
                        </button>
                    </div>
                </div>
            )}

            <button
                ref={triggerRef}
                type="button"
                aria-controls="accessibility-panel"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-label="Pengaturan aksesibilitas: perbesar teks dan kontras tinggi"
                data-testid="accessibility-toggle"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-forest-deep,#123524)] text-white shadow-lg transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <Accessibility className="size-7" aria-hidden="true" />
            </button>
        </div>
    );
}

export default AccessibilityToolbar;
