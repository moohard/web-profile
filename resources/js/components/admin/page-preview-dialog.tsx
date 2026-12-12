import { PreviewDialog } from '@/components/admin/preview-dialog';

type PagePreviewPayload = {
    mode: 'Code' | 'Template';
    template_key: string;
    title: string;
    content: string;
};

/**
 * Dialog pratinjau halaman — wrapper tipis di atas dialog generik dengan
 * render artikel template. API dipertahankan untuk kompatibilitas form.
 */
export function PagePreviewDialog({
    endpoint,
    payload,
}: {
    endpoint: string;
    payload: () => PagePreviewPayload;
}) {
    return (
        <PreviewDialog<PagePreviewPayload, PagePreviewPayload>
            endpoint={endpoint}
            payload={payload}
            emptyTitle="Pratinjau halaman"
            previewTitle={(preview) => preview.title}
            renderPreview={(preview) => (
                <article
                    data-template={preview.template_key}
                    className="prose max-w-none rounded-lg border bg-background p-4"
                >
                    <h1>{preview.title}</h1>
                    <div
                        dangerouslySetInnerHTML={{
                            __html: preview.content,
                        }}
                    />
                </article>
            )}
        />
    );
}
