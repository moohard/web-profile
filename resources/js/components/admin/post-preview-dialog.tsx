import { PreviewDialog } from '@/components/admin/preview-dialog';

type PostPreviewPayload = {
    title: string;
    body: string;
};

/**
 * Dialog pratinjau artikel — draft tersanitasi server dan belum disimpan.
 * Payload dibaca dari tab bahasa aktif saat tombol diklik.
 */
export function PostPreviewDialog({
    endpoint,
    payload,
}: {
    endpoint: string;
    payload: () => PostPreviewPayload;
}) {
    return (
        <PreviewDialog<PostPreviewPayload, PostPreviewPayload>
            endpoint={endpoint}
            payload={payload}
            emptyTitle="Pratinjau artikel"
            previewTitle={(preview) => preview.title}
            renderPreview={(preview) => (
                <article className="prose max-w-none rounded-lg border bg-background p-4">
                    <h1>{preview.title}</h1>
                    <div
                        dangerouslySetInnerHTML={{
                            __html: preview.body,
                        }}
                    />
                </article>
            )}
        />
    );
}
