import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { readXsrfToken } from '@/components/admin/ai-suggest-button';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { parseJsonBody } from '@/lib/http-json';

const VIEWPORTS = [
    { key: 'mobile', label: 'Mobile', width: '375px', icon: Smartphone },
    { key: 'tablet', label: 'Tablet', width: '768px', icon: Tablet },
    { key: 'desktop', label: 'Desktop', width: '100%', icon: Monitor },
] as const;

type ViewportKey = (typeof VIEWPORTS)[number]['key'];

type PreviewDialogProps<TPayload, TPreview> = {
    endpoint: string;
    payload: () => TPayload;
    /** Judul dialog saat belum ada pratinjau. */
    emptyTitle: string;
    /** Judul dialog dari data pratinjau. */
    previewTitle: (preview: TPreview) => string;
    /** Isi pratinjau dari data tersanitasi server. */
    renderPreview: (preview: TPreview) => ReactNode;
};

/**
 * Dialog pratinjau generik: kirim draft ke endpoint, tampilkan HTML
 * tersanitasi dengan pilihan viewport mobile/tablet/desktop. Dipakai
 * pratinjau halaman dan artikel.
 */
export function PreviewDialog<TPayload, TPreview>({
    endpoint,
    payload,
    emptyTitle,
    previewTitle,
    renderPreview,
}: PreviewDialogProps<TPayload, TPreview>) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [preview, setPreview] = useState<TPreview | null>(null);
    const [viewport, setViewport] = useState<ViewportKey>('desktop');
    const activeViewport =
        VIEWPORTS.find((option) => option.key === viewport) ?? VIEWPORTS[2];

    async function requestPreview() {
        setOpen(true);
        setLoading(true);
        setError(null);
        setPreview(null);

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': readXsrfToken(),
                },
                credentials: 'same-origin',
                body: JSON.stringify(payload()),
            });
            const result = await parseJsonBody<{
                preview?: TPreview;
                message?: string;
            }>(response);

            if (
                result.error !== undefined ||
                result.data.preview === undefined
            ) {
                setError(result.error ?? 'Draft tidak dapat dipratinjau.');

                return;
            }

            setPreview(result.data.preview);
        } catch {
            setError('Gagal menghubungi endpoint pratinjau.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <Button type="button" variant="outline" onClick={requestPreview}>
                Pratinjau
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogHeader>
                        <DialogTitle>
                            {preview ? previewTitle(preview) : emptyTitle}
                        </DialogTitle>
                        <DialogDescription>
                            Draft tersanitasi dan belum disimpan.
                        </DialogDescription>
                    </DialogHeader>

                    <div
                        className="flex flex-wrap items-center gap-2"
                        role="group"
                        aria-label="Lebar pratinjau"
                    >
                        {VIEWPORTS.map((option) => (
                            <Button
                                key={option.key}
                                type="button"
                                size="sm"
                                variant={
                                    viewport === option.key
                                        ? 'default'
                                        : 'outline'
                                }
                                aria-pressed={viewport === option.key}
                                data-testid={`preview-viewport-${option.key}`}
                                onClick={() => setViewport(option.key)}
                            >
                                <option.icon className="mr-1.5 size-4" />
                                {option.label}
                            </Button>
                        ))}
                    </div>

                    {loading && (
                        <div className="min-h-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
                    )}
                    {error && (
                        <p className="text-sm text-destructive">{error}</p>
                    )}
                    {!loading && !error && preview && (
                        <div
                            className="mx-auto w-full transition-[max-width] duration-300"
                            style={{ maxWidth: activeViewport.width }}
                            data-testid="preview-frame"
                        >
                            {renderPreview(preview)}
                            <p className="mt-2 text-center text-xs text-muted-foreground">
                                {activeViewport.label}
                                {activeViewport.width !== '100%'
                                    ? ` · ${activeViewport.width}`
                                    : ''}
                            </p>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
