import { Head, useForm, useHttp } from '@inertiajs/react';
import { useRef } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ICON_NAMES } from '@/lib/lucide-icon';
import homepageLinks from '@/routes/admin/homepage-links';
import { GROUP_LABELS } from './index';
import type { HomepageLink } from './index';

type LinkForm = {
    group: string;
    title: string;
    description: string;
    url: string;
    icon: string;
    cta_label: string;
    badge: string;
    accent: string;
    tier: string;
    is_external: boolean;
    is_active: boolean;
    sort_order: number;
};

const ICON_SUGGESTIONS = ICON_NAMES;

const selectClass =
    'h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs';

export default function HomepageLinkForm({ link }: { link?: HomepageLink }) {
    const editing = link !== undefined;
    const form = useForm<LinkForm>({
        group: link?.group ?? 'quick_access',
        title: link?.title ?? '',
        description: link?.description ?? '',
        url: link?.url ?? '',
        icon: link?.icon ?? '',
        cta_label: link?.cta_label ?? '',
        badge: link?.badge ?? '',
        accent: link?.accent ?? 'green',
        tier: link?.tier ?? 'secondary',
        is_external: link?.is_external ?? false,
        is_active: link?.is_active ?? true,
        sort_order: link?.sort_order ?? 0,
    });

    const isQuickAccess = form.data.group === 'quick_access';
    const isLiveInfo = form.data.group === 'live_info';
    const isDocument = form.data.group === 'document';
    const fileInputRef = useRef<HTMLInputElement>(null);
    const upload = useHttp<{ file: File | null }, { url: string }>({
        file: null,
    });

    function handleDocumentSelected(
        event: React.ChangeEvent<HTMLInputElement>,
    ) {
        const file = event.target.files?.[0];

        if (!file) {
            return;
        }

        upload.setData('file', file);
        upload.post(homepageLinks.uploadDocument.url(), {
            onSuccess: (response) => {
                form.setData('url', response.url);
            },
        });
    }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            icon: isQuickAccess ? data.icon : '',
            cta_label: isQuickAccess ? data.cta_label : '',
            tier: isQuickAccess ? data.tier : '',
            badge: isLiveInfo ? data.badge : '',
            accent: isQuickAccess || isLiveInfo ? data.accent : '',
        }));

        if (editing) {
            form.put(homepageLinks.update.url(link.id));
        } else {
            form.post(homepageLinks.store.url());
        }
    }

    return (
        <>
            <Head
                title={editing ? 'Ubah item beranda' : 'Tambah item beranda'}
            />
            <div className="space-y-6 p-6">
                <h1 className="text-2xl font-semibold">
                    {editing ? 'Ubah item beranda' : 'Tambah item beranda'}
                </h1>
                <form onSubmit={submit} className="max-w-2xl space-y-4">
                    <div className="space-y-1">
                        <Label htmlFor="group">Bagian</Label>
                        <select
                            id="group"
                            data-testid="homepage-link-group"
                            className={selectClass}
                            value={form.data.group}
                            onChange={(event) =>
                                form.setData('group', event.target.value)
                            }
                        >
                            {Object.entries(GROUP_LABELS).map(
                                ([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ),
                            )}
                        </select>
                        <InputError message={form.errors.group} />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="title">Judul</Label>
                        <Input
                            id="title"
                            data-testid="homepage-link-title"
                            value={form.data.title}
                            onChange={(event) =>
                                form.setData('title', event.target.value)
                            }
                        />
                        <InputError message={form.errors.title} />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="description">Deskripsi</Label>
                        <textarea
                            id="description"
                            data-testid="homepage-link-description"
                            value={form.data.description}
                            onChange={(event) =>
                                form.setData('description', event.target.value)
                            }
                            className="min-h-20 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs"
                        />
                        <InputError message={form.errors.description} />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="url">
                            Tautan (URL penuh atau path seperti /prodeo)
                        </Label>
                        {isDocument && (
                            <div className="flex items-center gap-3">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf,.doc,.docx,.xls,.xlsx"
                                    data-testid="homepage-link-document-file"
                                    className="hidden"
                                    onChange={handleDocumentSelected}
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={upload.processing}
                                    data-testid="homepage-link-document-upload"
                                    onClick={() =>
                                        fileInputRef.current?.click()
                                    }
                                >
                                    {upload.processing
                                        ? 'Mengunggah…'
                                        : 'Unggah berkas'}
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                    PDF/DOC/DOCX/XLS/XLSX, maks 10 MB. URL
                                    otomatis terisi setelah unggah berhasil.
                                </p>
                            </div>
                        )}
                        {upload.hasErrors && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                Unggah berkas gagal. Pastikan format dan ukuran
                                berkas sesuai.
                            </p>
                        )}
                        <Input
                            id="url"
                            data-testid="homepage-link-url"
                            value={form.data.url}
                            onChange={(event) =>
                                form.setData('url', event.target.value)
                            }
                            placeholder="https://… atau /halaman"
                        />
                        <InputError message={form.errors.url} />
                    </div>

                    {isQuickAccess && (
                        <>
                            <div className="space-y-1">
                                <Label htmlFor="icon">Ikon (Lucide)</Label>
                                <Input
                                    id="icon"
                                    list="icon-suggestions"
                                    data-testid="homepage-link-icon"
                                    value={form.data.icon}
                                    onChange={(event) =>
                                        form.setData('icon', event.target.value)
                                    }
                                    placeholder="FileText"
                                />
                                <datalist id="icon-suggestions">
                                    {ICON_SUGGESTIONS.map((name) => (
                                        <option key={name} value={name} />
                                    ))}
                                </datalist>
                                <p className="text-xs text-muted-foreground">
                                    Pilih dari daftar ikon yang tersedia (klik
                                    kolom untuk melihat saran). Nama di luar
                                    daftar akan memakai ikon default.
                                </p>
                                <InputError message={form.errors.icon} />
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="cta_label">Teks tombol</Label>
                                <Input
                                    id="cta_label"
                                    data-testid="homepage-link-cta"
                                    value={form.data.cta_label}
                                    onChange={(event) =>
                                        form.setData(
                                            'cta_label',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Cek Perkara"
                                />
                                <InputError message={form.errors.cta_label} />
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="tier">Tier tampilan</Label>
                                <select
                                    id="tier"
                                    data-testid="homepage-link-tier"
                                    className={selectClass}
                                    value={form.data.tier}
                                    onChange={(event) =>
                                        form.setData('tier', event.target.value)
                                    }
                                >
                                    <option value="primary">
                                        Primary (kartu besar, maks 4)
                                    </option>
                                    <option value="secondary">
                                        Secondary (pil tautan)
                                    </option>
                                </select>
                                <InputError message={form.errors.tier} />
                            </div>
                        </>
                    )}

                    {isLiveInfo && (
                        <div className="space-y-1">
                            <Label htmlFor="badge">Badge</Label>
                            <Input
                                id="badge"
                                data-testid="homepage-link-badge"
                                value={form.data.badge}
                                onChange={(event) =>
                                    form.setData('badge', event.target.value)
                                }
                                placeholder="Live Data"
                            />
                            <InputError message={form.errors.badge} />
                        </div>
                    )}

                    {(isQuickAccess || isLiveInfo) && (
                        <div className="space-y-1">
                            <Label htmlFor="accent">Warna aksen</Label>
                            <select
                                id="accent"
                                data-testid="homepage-link-accent"
                                className={selectClass}
                                value={form.data.accent}
                                onChange={(event) =>
                                    form.setData('accent', event.target.value)
                                }
                            >
                                <option value="green">Hijau</option>
                                <option value="gold">Gold</option>
                                <option value="orange">Orange</option>
                            </select>
                            <InputError message={form.errors.accent} />
                        </div>
                    )}

                    <div className="space-y-1">
                        <Label htmlFor="sort_order">Urutan</Label>
                        <Input
                            id="sort_order"
                            type="number"
                            data-testid="homepage-link-sort"
                            value={form.data.sort_order}
                            onChange={(event) =>
                                form.setData(
                                    'sort_order',
                                    Number(event.target.value) || 0,
                                )
                            }
                        />
                        <InputError message={form.errors.sort_order} />
                    </div>

                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="is_external"
                            data-testid="homepage-link-external"
                            checked={form.data.is_external}
                            onCheckedChange={(checked) =>
                                form.setData('is_external', checked === true)
                            }
                        />
                        <Label htmlFor="is_external">
                            Buka di tab baru (tautan eksternal)
                        </Label>
                    </div>

                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="is_active"
                            data-testid="homepage-link-active"
                            checked={form.data.is_active}
                            onCheckedChange={(checked) =>
                                form.setData('is_active', checked === true)
                            }
                        />
                        <Label htmlFor="is_active">Tampilkan di beranda</Label>
                    </div>

                    <div className="flex gap-2">
                        <Button
                            type="submit"
                            disabled={form.processing}
                            data-testid="homepage-link-submit"
                        >
                            {form.processing ? 'Menyimpan…' : 'Simpan'}
                        </Button>
                        <Button variant="outline" asChild>
                            <a href={homepageLinks.index.url()}>Batal</a>
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
