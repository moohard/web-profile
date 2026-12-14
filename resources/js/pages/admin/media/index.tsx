import { Head, Link, router, useForm } from '@inertiajs/react';
import { FileText, Search, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes/admin';
import {
    destroy,
    index as mediaIndex,
    store,
    update,
} from '@/routes/admin/media';

type Locale = { code: string; name: string };

type MediaUsage = {
    type: string;
    label: string;
    url: string | null;
};

type MediaItem = {
    id: number;
    file_name: string;
    mime_type: string;
    is_pdf?: boolean;
    size: number;
    collection_name: string;
    model_type: string;
    model_id: number;
    url: string;
    thumb_url: string;
    alt: string;
    alt_overrides: Record<string, string>;
    usages?: MediaUsage[];
    usage_count?: number;
};

type MediaPage = {
    data: MediaItem[];
    links?: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
    total: number;
};

type MediaFilters = {
    search: string | null;
    type: 'all' | 'image' | 'pdf';
};

type UploadForm = {
    file: File | null;
    alt: string;
};

type AltForm = {
    alt: string;
    alt_overrides: Record<string, string>;
};

function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Kartu item pustaka media: pratinjau gambar/PDF, penjelasan alt text sederhana,
 * lokasi penggunaan berkas, dan perlindungan penghapusan berkas yang terpakai.
 */
function MediaCard({
    item,
    locales,
    onRequestDelete,
}: {
    item: MediaItem;
    locales: Locale[];
    onRequestDelete: (item: MediaItem) => void;
}) {
    const altForm = useForm<AltForm>({
        alt: item.alt ?? '',
        alt_overrides: item.alt_overrides ?? {},
    });
    const [showOverrides, setShowOverrides] = useState(false);
    const isPdf = item.is_pdf === true || item.mime_type === 'application/pdf';
    const usages = item.usages ?? [];
    const usageCount = item.usage_count ?? usages.length;

    function saveAlt(e: React.FormEvent) {
        e.preventDefault();
        altForm.patch(update.url(item.id), {
            preserveScroll: true,
            preserveState: true,
        });
    }

    return (
        <div
            data-testid={`media-library-card-${item.id}`}
            className="flex flex-col justify-between space-y-2.5 rounded-lg border bg-card p-3"
        >
            <div className="space-y-2">
                {isPdf ? (
                    <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-md border bg-muted/40 p-3 text-center transition-colors hover:bg-muted"
                    >
                        <FileText
                            className="size-10 text-primary"
                            aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-primary underline">
                            Buka dokumen PDF
                        </span>
                    </a>
                ) : (
                    <img
                        src={item.thumb_url || item.url}
                        alt={item.alt || item.file_name}
                        className="aspect-square w-full rounded-md border object-cover"
                        loading="lazy"
                    />
                )}

                <div className="space-y-1">
                    <p
                        className="truncate text-xs font-medium"
                        title={item.file_name}
                    >
                        {item.file_name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                            {isPdf ? 'Dokumen PDF' : 'Gambar'}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                            {formatFileSize(item.size)}
                        </span>
                    </div>
                </div>

                <div className="rounded-md bg-muted/50 px-2 py-1.5 text-[11px]">
                    {usageCount === 0 ? (
                        <span className="text-muted-foreground">
                            Belum digunakan di halaman/konten
                        </span>
                    ) : (
                        <div className="space-y-1">
                            <p className="font-medium text-foreground">
                                Digunakan di {usageCount} tempat:
                            </p>
                            <ul className="space-y-0.5">
                                {usages.slice(0, 2).map((usage, idx) => (
                                    <li
                                        key={`${usage.label}-${idx}`}
                                        className="truncate"
                                    >
                                        {usage.url ? (
                                            <Link
                                                href={usage.url}
                                                className="text-primary hover:underline"
                                            >
                                                {usage.label}
                                            </Link>
                                        ) : (
                                            <span>{usage.label}</span>
                                        )}
                                    </li>
                                ))}
                                {usages.length > 2 && (
                                    <li className="text-muted-foreground">
                                        +{usages.length - 2} lainnya
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                </div>
            </div>

            <div className="space-y-2 pt-1">
                <form onSubmit={saveAlt} className="space-y-1.5">
                    <Label htmlFor={`alt-${item.id}`} className="text-[11px]">
                        {isPdf
                            ? 'Judul / keterangan dokumen'
                            : 'Deskripsi gambar'}
                    </Label>
                    <Input
                        id={`alt-${item.id}`}
                        value={altForm.data.alt}
                        onChange={(e) => altForm.setData('alt', e.target.value)}
                        placeholder={
                            isPdf
                                ? 'Mis. Laporan Tahunan 2026'
                                : 'Jelaskan isi gambar secara singkat'
                        }
                        className="h-8 text-xs"
                    />
                    <InputError message={altForm.errors.alt} />

                    {!isPdf && locales.length > 1 && (
                        <button
                            type="button"
                            className="text-[10px] text-muted-foreground underline"
                            onClick={() => setShowOverrides((v) => !v)}
                        >
                            {showOverrides
                                ? 'Sembunyikan terjemahan deskripsi'
                                : 'Deskripsi per bahasa (opsional)'}
                        </button>
                    )}

                    {showOverrides &&
                        locales.map((l) => (
                            <Input
                                key={l.code}
                                value={altForm.data.alt_overrides[l.code] ?? ''}
                                onChange={(e) =>
                                    altForm.setData('alt_overrides', {
                                        ...altForm.data.alt_overrides,
                                        [l.code]: e.target.value,
                                    })
                                }
                                placeholder={`Deskripsi (${l.name})`}
                                className="h-8 text-xs"
                            />
                        ))}

                    <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={altForm.processing}
                    >
                        {altForm.processing
                            ? 'Menyimpan…'
                            : 'Simpan keterangan'}
                    </Button>
                </form>

                <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => onRequestDelete(item)}
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Hapus
                </Button>
            </div>
        </div>
    );
}

export default function MediaIndex({
    media,
    locales,
    filters = { search: null, type: 'all' },
}: {
    media: MediaPage;
    locales: Locale[];
    filters?: MediaFilters;
}) {
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const form = useForm<UploadForm>({
        file: null,
        alt: '',
    });

    function submitUpload(e: React.FormEvent) {
        e.preventDefault();
        form.post(store.url(), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => form.reset('file', 'alt'),
        });
    }

    function applyFilter(next: Partial<MediaFilters>) {
        const searchVal =
            next.search !== undefined ? next.search : searchInput.trim();
        const typeVal = next.type !== undefined ? next.type : filters.type;

        const query: Record<string, string> = {};

        if (searchVal) {
            query.search = searchVal;
        }

        if (typeVal && typeVal !== 'all') {
            query.type = typeVal;
        }

        router.get(mediaIndex.url({ query }), undefined, {
            preserveState: true,
            preserveScroll: true,
        });
    }

    function confirmDelete() {
        if (!deleteTarget) {
            return;
        }

        const targetId = deleteTarget.id;
        setDeleteError(null);
        router.delete(destroy.url(targetId), {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
            onError: (errors) => {
                // Server menolak penghapusan berkas yang masih direferensikan
                // (422, key `media`); dialog tetap terbuka agar alasannya terbaca.
                setDeleteError(
                    errors.media ??
                        'Berkas tidak dapat dihapus. Muat ulang halaman lalu coba lagi.',
                );
            },
        });
    }

    return (
        <>
            <Head title="Pustaka Media" />
            <div className="space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-semibold">Pustaka Media</h1>
                    <p className="text-sm text-muted-foreground">
                        Unggah dan kelola foto kegiatan, gambar sampul, maupun
                        dokumen PDF resmi di satu tempat untuk dipakai ulang di
                        berita, halaman, dan beranda.
                    </p>
                </div>

                <form
                    onSubmit={submitUpload}
                    data-testid="media-upload-form"
                    className="grid grid-cols-1 items-end gap-4 rounded-xl border bg-card p-4 md:grid-cols-[1fr_1fr_auto]"
                    encType="multipart/form-data"
                >
                    <div className="space-y-1">
                        <Label htmlFor="media-file">
                            Pilih gambar atau dokumen PDF
                        </Label>
                        <Input
                            id="media-file"
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                            onChange={(e) =>
                                form.setData(
                                    'file',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                        />
                        <p className="text-xs text-muted-foreground">
                            Format JPG, PNG, WebP (maks. 10 MB) atau PDF (maks.
                            20 MB).
                        </p>
                        <InputError message={form.errors.file} />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="media-alt">
                            Deskripsi singkat (teks alternatif)
                        </Label>
                        <Input
                            id="media-alt"
                            value={form.data.alt}
                            onChange={(e) =>
                                form.setData('alt', e.target.value)
                            }
                            placeholder="Contoh: Gedung Pengadilan Agama Penajam"
                        />
                        <p className="text-xs text-muted-foreground">
                            Membantu pengunjung tunanetra (pembaca layar) dan
                            pencarian Google memahami isi berkas.
                        </p>
                        <InputError message={form.errors.alt} />
                    </div>

                    <Button
                        type="submit"
                        disabled={form.processing || !form.data.file}
                        data-testid="media-upload-submit"
                    >
                        <Upload className="size-4" aria-hidden="true" />
                        {form.processing ? 'Mengunggah…' : 'Unggah ke pustaka'}
                    </Button>

                    {form.progress && (
                        <progress
                            value={form.progress.percentage}
                            max={100}
                            className="h-2 w-full md:col-span-3"
                        >
                            {form.progress.percentage}%
                        </progress>
                    )}
                </form>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                        role="tablist"
                        aria-label="Filter jenis berkas"
                        className="flex flex-wrap gap-1.5"
                    >
                        {(
                            [
                                { value: 'all', label: 'Semua berkas' },
                                { value: 'image', label: 'Gambar' },
                                { value: 'pdf', label: 'Dokumen PDF' },
                            ] as const
                        ).map((tab) => (
                            <Button
                                key={tab.value}
                                type="button"
                                size="sm"
                                variant={
                                    filters.type === tab.value
                                        ? 'default'
                                        : 'outline'
                                }
                                onClick={() => applyFilter({ type: tab.value })}
                            >
                                {tab.label}
                            </Button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ search: searchInput.trim() });
                        }}
                        className="flex items-center gap-2"
                    >
                        <Input
                            type="search"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari nama berkas atau deskripsi…"
                            aria-label="Cari media"
                            className="w-64"
                        />
                        <Button type="submit" variant="outline" size="sm">
                            <Search className="size-4" aria-hidden="true" />
                            Cari
                        </Button>
                    </form>
                </div>

                {media.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-8 text-center">
                        <p className="text-sm text-muted-foreground">
                            {filters.search || filters.type !== 'all'
                                ? 'Tidak ada berkas yang cocok dengan pencarian atau filter ini.'
                                : 'Belum ada media di pustaka. Unggah gambar atau dokumen PDF melalui formulir di atas.'}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                        {media.data.map((item) => (
                            <MediaCard
                                key={item.id}
                                item={item}
                                locales={locales}
                                onRequestDelete={setDeleteTarget}
                            />
                        ))}
                    </div>
                )}

                {media.last_page > 1 && media.links && (
                    <nav
                        aria-label="Halaman pustaka media"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {media.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    preserveState
                                    preserveScroll
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                    className={`rounded-md border px-3 py-1.5 text-sm ${
                                        link.active
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted'
                                    }`}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : (
                                <span
                                    key={`${link.label}-${index}`}
                                    className="rounded-md border px-3 py-1.5 text-sm text-muted-foreground opacity-50"
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ),
                        )}
                    </nav>
                )}
            </div>

            <Dialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                        setDeleteError(null);
                    }
                }}
            >
                <DialogContent data-testid="media-delete-dialog">
                    <DialogHeader>
                        <DialogTitle>Hapus berkas media?</DialogTitle>
                        <DialogDescription>
                            {deleteTarget &&
                            (deleteTarget.usage_count ?? 0) > 0 ? (
                                <>
                                    Perhatian: berkas{' '}
                                    <strong>{deleteTarget.file_name}</strong>{' '}
                                    masih digunakan di{' '}
                                    <strong>
                                        {deleteTarget.usage_count} tempat
                                    </strong>{' '}
                                    (
                                    {(deleteTarget.usages ?? [])
                                        .map((u) => u.label)
                                        .join(', ')}
                                    ). Berkas yang masih digunakan tidak dapat
                                    dihapus; hapus atau ganti referensinya di
                                    tempat-tempat tersebut terlebih dahulu.
                                </>
                            ) : (
                                <>
                                    Berkas{' '}
                                    <strong>{deleteTarget?.file_name}</strong>{' '}
                                    akan dihapus secara permanen dari pustaka
                                    media.
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    {deleteError && (
                        <p
                            role="alert"
                            className="text-sm text-destructive"
                            data-testid="media-delete-error"
                        >
                            {deleteError}
                        </p>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setDeleteTarget(null);
                                setDeleteError(null);
                            }}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={(deleteTarget?.usage_count ?? 0) > 0}
                            data-testid="media-confirm-delete"
                        >
                            Hapus permanen
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

MediaIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Pustaka Media',
            href: mediaIndex(),
        },
    ],
};
