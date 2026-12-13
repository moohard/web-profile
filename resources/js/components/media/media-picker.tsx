import { useHttp } from '@inertiajs/react';
import { FileText, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { picker as mediaPicker, quickUpload } from '@/routes/admin/media';

type MediaItem = {
    id: number;
    file_name: string;
    mime_type?: string;
    is_pdf?: boolean;
    url: string;
    thumb_url?: string;
    alt?: string;
};

type MediaPickerMeta = {
    current_page: number;
    last_page: number;
    total: number;
};

type MediaPickerResponse = {
    data: MediaItem[];
    meta?: MediaPickerMeta;
};

type QuickUploadResponse = {
    data: MediaItem;
};

/**
 * Modal pemilih media untuk editor / form fitur admin.
 * Memuat dan mengunggah via HTTP mandiri agar state draf editor tetap utuh.
 */
export function MediaPicker({
    onPick,
    acceptType = 'image',
    triggerLabel = 'Pilih media',
}: {
    onPick: (mediaId: number, url: string) => void;
    acceptType?: 'image' | 'pdf' | 'all';
    triggerLabel?: string;
}) {
    const [open, setOpen] = useState(false);
    const [media, setMedia] = useState<MediaItem[]>([]);
    const [meta, setMeta] = useState<MediaPickerMeta>({
        current_page: 1,
        last_page: 1,
        total: 0,
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const { get, processing, cancel } = useHttp<
        Record<string, never>,
        MediaPickerResponse
    >({});

    const uploader = useHttp<
        { file: File | null; temporary?: boolean },
        QuickUploadResponse
    >({
        file: null,
        temporary: false,
    });

    function buildPickerUrl(pageNumber: number, search: string): string {
        const base = mediaPicker.url();
        const params = new URLSearchParams();

        if (acceptType !== 'all') {
            params.set('type', acceptType);
        }

        if (search.trim() !== '') {
            params.set('search', search.trim());
        }

        if (pageNumber > 1) {
            params.set('page', String(pageNumber));
        }

        const qs = params.toString();

        return qs !== '' ? `${base}?${qs}` : base;
    }

    function load(pageNumber = 1, search = searchQuery) {
        setError(null);
        get(buildPickerUrl(pageNumber, search), {
            onSuccess: (response) => {
                setMedia(response.data);

                if (response.meta) {
                    setMeta(response.meta);
                } else {
                    setMeta({
                        current_page: 1,
                        last_page: 1,
                        total: response.data.length,
                    });
                }
            },
            onHttpException: () => {
                setError('Media tidak dapat dimuat.');
            },
            onNetworkError: () => {
                setError('Koneksi gagal saat memuat media.');
            },
        }).catch(() => undefined);
    }

    function handleUploadFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0] ?? null;
        event.target.value = '';

        if (!file) {
            return;
        }

        setError(null);
        uploader.transform(() => ({ file, temporary: false }));
        uploader
            .post(quickUpload.url(), {
                onSuccess: (response) => {
                    onPick(response.data.id, response.data.url);
                    setOpen(false);
                },
                onHttpException: () => {
                    setError(
                        'Gagal mengunggah berkas. Pastikan format dan ukuran sesuai ketentuan.',
                    );
                },
                onNetworkError: () => {
                    setError('Koneksi gagal saat mengunggah berkas.');
                },
            })
            .catch(() => undefined);
    }

    const fileAcceptAttr =
        acceptType === 'pdf'
            ? '.pdf,application/pdf'
            : acceptType === 'all'
              ? 'image/jpeg,image/png,image/webp,.pdf,application/pdf'
              : 'image/jpeg,image/png,image/webp';

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);

                if (value) {
                    load(1, searchQuery);
                } else {
                    cancel();
                }
            }}
        >
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="media-picker-trigger"
                >
                    {triggerLabel}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Pilih dari Pustaka Media</DialogTitle>
                </DialogHeader>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-1 items-center gap-2">
                        <Input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    load(1, searchQuery);
                                }
                            }}
                            placeholder="Cari nama berkas atau deskripsi…"
                            className="h-8 text-sm"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => load(1, searchQuery)}
                        >
                            Cari
                        </Button>
                    </div>

                    <div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept={fileAcceptAttr}
                            className="sr-only"
                            onChange={handleUploadFile}
                            data-testid="media-picker-upload-input"
                        />
                        <Button
                            type="button"
                            size="sm"
                            disabled={uploader.processing}
                            onClick={() => fileInputRef.current?.click()}
                            data-testid="media-picker-upload-button"
                        >
                            <Upload className="size-3.5" aria-hidden="true" />
                            {uploader.processing
                                ? 'Mengunggah…'
                                : 'Unggah baru'}
                        </Button>
                    </div>
                </div>

                {processing && media.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Memuat media…
                    </p>
                ) : error !== null ? (
                    <div className="space-y-2">
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => load(meta.current_page, searchQuery)}
                        >
                            Coba lagi
                        </Button>
                    </div>
                ) : media.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        {searchQuery.trim() !== ''
                            ? 'Tidak ada berkas yang cocok dengan kata kunci pencarian.'
                            : 'Belum ada berkas di pustaka. Klik tombol "Unggah baru" di kanan atas untuk menambahkan gambar langsung dari perangkat Anda.'}
                    </p>
                ) : (
                    <>
                        <div className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">
                            {media.map((item) => {
                                const isPdf =
                                    item.is_pdf === true ||
                                    item.mime_type === 'application/pdf';

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        data-testid={`media-item-${item.id}`}
                                        className="group flex flex-col rounded-md border p-1.5 text-left transition hover:ring-2 hover:ring-primary"
                                        onClick={() => {
                                            onPick(item.id, item.url);
                                            setOpen(false);
                                        }}
                                    >
                                        {isPdf ? (
                                            <div className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded bg-muted/50 p-2">
                                                <FileText
                                                    className="size-8 text-primary"
                                                    aria-hidden="true"
                                                />
                                                <span className="text-[10px] font-medium text-muted-foreground">
                                                    PDF
                                                </span>
                                            </div>
                                        ) : (
                                            <img
                                                src={item.thumb_url || item.url}
                                                alt={item.alt || item.file_name}
                                                className="aspect-square w-full rounded object-cover"
                                                loading="lazy"
                                            />
                                        )}
                                        <span className="mt-1 w-full truncate text-[11px] text-muted-foreground group-hover:text-foreground">
                                            {item.alt || item.file_name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {meta.last_page > 1 && (
                            <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                                <span>
                                    Halaman {meta.current_page} dari{' '}
                                    {meta.last_page} ({meta.total} berkas)
                                </span>
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            processing || meta.current_page <= 1
                                        }
                                        onClick={() =>
                                            load(
                                                meta.current_page - 1,
                                                searchQuery,
                                            )
                                        }
                                        data-testid="media-picker-prev-page"
                                    >
                                        Sebelumnya
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                            processing ||
                                            meta.current_page >= meta.last_page
                                        }
                                        onClick={() =>
                                            load(
                                                meta.current_page + 1,
                                                searchQuery,
                                            )
                                        }
                                        data-testid="media-picker-next-page"
                                    >
                                        Berikutnya
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
