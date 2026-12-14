import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    Plus,
} from 'lucide-react';
import { useState } from 'react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    buildLanguageTabErrors,
    erroredLanguageId,
} from '@/lib/translation-errors';
import { dashboard } from '@/routes/admin';
import menusRoutes, { index as menusIndex } from '@/routes/admin/menus';

type Translation = {
    language_id: number;
    label: string;
    caption?: string | null;
};

type MenuItem = {
    id: number;
    parent_id: number | null;
    link_type: 'Page' | 'ContentArchive' | 'ContentSingle' | 'Url';
    link_ref: string | null;
    url: string | null;
    sort_order: number;
    isBrokenLink?: boolean;
    translations: Translation[];
    children: MenuItem[];
};

type Menu = {
    id: number;
    name: string;
    location: 'Header' | 'Footer';
    items: MenuItem[];
};

type PageOption = { id: number; title: string };
type ContentTypeOption = { id: number; name: string };
type PostOption = { id: number; title: string; typeName: string };

type MenuFormData = { name: string; location: 'Header' | 'Footer' };

type ItemFormData = {
    parent_id: number | null;
    link_type: MenuItem['link_type'];
    link_ref: string;
    url: string;
    sort_order: number;
    caption: string;
    translations: Record<number, string>;
};

const LOCATION_LABELS: Record<Menu['location'], string> = {
    Header: 'Navigasi Atas (Header Website)',
    Footer: 'Navigasi Bawah (Footer Website)',
};

const LINK_TYPE_LABELS: Record<MenuItem['link_type'], string> = {
    Page: 'Halaman Profil',
    ContentArchive: 'Daftar Jenis Konten',
    ContentSingle: 'Satu Berita / Artikel',
    Url: 'Alamat URL Bebas',
};

function labelFor(item: MenuItem, languages: LanguageOption[]): string {
    const translation = item.translations.find(
        (entry) => entry.language_id === languages[0]?.id,
    );

    return translation?.label ?? item.translations[0]?.label ?? '(tanpa label)';
}

function translationValues(
    languages: LanguageOption[],
    item?: MenuItem,
): Record<number, string> {
    return Object.fromEntries(
        languages.map((language) => [
            language.id,
            item?.translations.find(
                (translation) => translation.language_id === language.id,
            )?.label ?? '',
        ]),
    );
}

function MenuDialog({ menu, onClose }: { menu?: Menu; onClose: () => void }) {
    const form = useForm<MenuFormData>({
        name: menu?.name ?? '',
        location: menu?.location ?? 'Header',
    });

    function submit(event: React.FormEvent) {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (menu) {
            form.put(menusRoutes.update.url(menu.id), options);
        } else {
            form.post(menusRoutes.store.url(), options);
        }
    }

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {menu ? 'Ubah kelompok menu' : 'Tambah kelompok menu'}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1">
                        <Label htmlFor="menu-name">Nama menu</Label>
                        <Input
                            id="menu-name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            placeholder="Mis. Menu Utama Atas"
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="menu-location">Lokasi penempatan</Label>
                        <Select
                            value={form.data.location}
                            onValueChange={(value: MenuFormData['location']) =>
                                form.setData('location', value)
                            }
                        >
                            <SelectTrigger
                                id="menu-location"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Header">
                                    {LOCATION_LABELS.Header}
                                </SelectItem>
                                <SelectItem value="Footer">
                                    {LOCATION_LABELS.Footer}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <InputError message={form.errors.location} />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ItemDialog({
    menu,
    parent,
    languages,
    pageOptions,
    contentTypeOptions,
    postOptions,
    onClose,
}: {
    menu: Menu;
    parent?: MenuItem;
    languages: LanguageOption[];
    pageOptions: PageOption[];
    contentTypeOptions: ContentTypeOption[];
    postOptions: PostOption[];
    onClose: () => void;
}) {
    const form = useForm<ItemFormData>({
        parent_id: parent?.id ?? null,
        link_type: 'Page',
        link_ref: '',
        url: '',
        sort_order: parent ? parent.children.length + 1 : menu.items.length + 1,
        caption: '',
        translations: translationValues(languages),
    });
    const [activeLanguageId, setActiveLanguageId] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const [targetSearch, setTargetSearch] = useState('');

    const [errorLanguageIds, setErrorLanguageIds] = useState<number[]>(() =>
        languages.map((language) => language.id),
    );
    const errorsAt = form.errors as Record<string, string | undefined>;
    const translationErrors = buildLanguageTabErrors(
        languages,
        errorLanguageIds,
        errorsAt,
    );

    function submit(event: React.FormEvent) {
        event.preventDefault();
        const submittedIds = languages
            .filter(
                (language) =>
                    form.data.translations[language.id]?.trim() !== '',
            )
            .map((language) => language.id);

        form.transform((data) => ({
            ...data,
            link_ref: data.link_type === 'Url' ? null : data.link_ref || null,
            url: data.link_type === 'Url' ? data.url || null : null,
            translations: submittedIds.map((langId) => ({
                language_id: langId,
                label: data.translations[langId] ?? '',
                caption: data.caption || null,
            })),
        }));
        form.post(menusRoutes.items.store.url(menu.id), {
            preserveScroll: true,
            onSuccess: onClose,
            onError: (errors: Record<string, unknown>) => {
                setErrorLanguageIds(submittedIds);
                const target = erroredLanguageId(
                    languages,
                    errors,
                    submittedIds,
                );

                if (target !== undefined) {
                    setActiveLanguageId(target);
                }
            },
        });
    }

    const rawOptions: { value: string; label: string }[] =
        form.data.link_type === 'Page'
            ? pageOptions.map((p) => ({
                  value: String(p.id),
                  label: p.title,
              }))
            : form.data.link_type === 'ContentArchive'
              ? contentTypeOptions.map((c) => ({
                    value: String(c.id),
                    label: c.name,
                }))
              : form.data.link_type === 'ContentSingle'
                ? postOptions.map((p) => ({
                      value: String(p.id),
                      label: `${p.title} (${p.typeName})`,
                  }))
                : [];

    const filteredTargetOptions =
        targetSearch.trim() === ''
            ? rawOptions
            : rawOptions.filter((opt) =>
                  opt.label
                      .toLowerCase()
                      .includes(targetSearch.trim().toLowerCase()),
              );

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {parent
                            ? `Tambah sub-menu di bawah "${labelFor(parent, languages)}"`
                            : 'Tambah item menu'}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <InputError message={errorsAt.translations} />
                    <LanguageTabs
                        languages={languages}
                        values={form.data.translations}
                        errors={translationErrors}
                        onChange={(languageId, value) =>
                            form.setData('translations', {
                                ...form.data.translations,
                                [languageId]: value,
                            })
                        }
                        idPrefix="menu-item"
                        active={activeLanguageId}
                        onActiveChange={setActiveLanguageId}
                    />
                    <div className="space-y-1">
                        <Label htmlFor="item-caption">
                            Keterangan singkat di bawah nama menu (opsional)
                        </Label>
                        <Input
                            id="item-caption"
                            data-testid="menu-item-caption"
                            value={form.data.caption}
                            onChange={(event) =>
                                form.setData('caption', event.target.value)
                            }
                            placeholder="Contoh: Visi, Misi & Struktur Organisasi"
                        />
                        <InputError message={form.errors.caption} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="link-type">Arahkan menu ke</Label>
                        <Select
                            value={form.data.link_type}
                            onValueChange={(value: MenuItem['link_type']) => {
                                form.setData('link_type', value);
                                form.setData('link_ref', '');
                                setTargetSearch('');
                            }}
                        >
                            <SelectTrigger
                                id="link-type"
                                className="w-full"
                                data-testid="menu-item-link-type"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Page">
                                    Halaman Profil
                                </SelectItem>
                                <SelectItem value="ContentArchive">
                                    Daftar Jenis Konten (mis. Berita)
                                </SelectItem>
                                <SelectItem value="ContentSingle">
                                    Satu Berita / Artikel Tertentu
                                </SelectItem>
                                <SelectItem value="Url">
                                    Alamat Tautan (URL) Bebas
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {form.data.link_type === 'Url' ? (
                        <div className="space-y-1">
                            <Label htmlFor="item-url">Alamat URL tujuan</Label>
                            <Input
                                id="item-url"
                                value={form.data.url}
                                onChange={(event) =>
                                    form.setData('url', event.target.value)
                                }
                                placeholder="/layanan atau https://..."
                            />
                            <InputError message={form.errors.url} />
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <Label htmlFor="target-search">
                                Cari & pilih tujuan berdasarkan judul
                            </Label>
                            <Input
                                id="target-search"
                                type="search"
                                value={targetSearch}
                                onChange={(e) =>
                                    setTargetSearch(e.target.value)
                                }
                                placeholder="Ketik untuk menyaring judul…"
                                className="h-8 text-sm"
                                data-testid="menu-target-search"
                            />
                            <Select
                                value={form.data.link_ref || undefined}
                                onValueChange={(value) =>
                                    form.setData('link_ref', value)
                                }
                            >
                                <SelectTrigger
                                    id="link-ref"
                                    className="w-full"
                                    data-testid="menu-item-target-select"
                                >
                                    <SelectValue placeholder="Pilih judul halaman/konten tujuan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredTargetOptions.length === 0 ? (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                            Tidak ada judul yang cocok.
                                        </div>
                                    ) : (
                                        filteredTargetOptions.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </SelectItem>
                                        ))
                                    )}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.link_ref} />
                        </div>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Tambah ke menu'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function flattenedItems(items: MenuItem[]): MenuItem[] {
    return items.flatMap((item) => [item, ...item.children]);
}

export default function MenusIndex({
    menus,
    languages,
    pageOptions,
    contentTypeOptions,
    postOptions,
}: {
    menus: Menu[];
    languages: LanguageOption[];
    pageOptions: PageOption[];
    contentTypeOptions: ContentTypeOption[];
    postOptions: PostOption[];
}) {
    const [menuDialog, setMenuDialog] = useState<number | 'new' | null>(null);
    const [itemDialog, setItemDialog] = useState<{
        menu: Menu;
        parent?: MenuItem;
    } | null>(null);

    function resolveTargetLabel(item: MenuItem): string {
        if (item.link_type === 'Url') {
            return item.url || '(URL kosong)';
        }

        const numericId = Number(item.link_ref);

        if (item.link_type === 'Page') {
            return (
                pageOptions.find((p) => p.id === numericId)?.title ??
                'Halaman tidak ditemukan'
            );
        }

        if (item.link_type === 'ContentArchive') {
            return (
                contentTypeOptions.find((c) => c.id === numericId)?.name ??
                'Jenis konten tidak ditemukan'
            );
        }

        return (
            postOptions.find((p) => p.id === numericId)?.title ??
            'Konten tidak ditemukan'
        );
    }

    function syncMenuTree(menu: Menu, nextTree: MenuItem[]) {
        router.put(
            menusRoutes.items.sync.url(menu.id),
            {
                items: flattenedItems(nextTree).map((item) => ({
                    id: item.id,
                    parent_id: item.parent_id,
                    link_type: item.link_type,
                    link_ref: item.link_ref,
                    url: item.url,
                    sort_order: item.sort_order,
                    translations: item.translations,
                })),
            },
            { preserveScroll: true },
        );
    }

    function saveCaption(menu: Menu, item: MenuItem, caption: string) {
        const current = item.translations[0]?.caption ?? '';

        if (current === caption) {
            return;
        }

        router.put(
            menusRoutes.items.sync.url(menu.id),
            {
                items: flattenedItems(menu.items).map((entry) => ({
                    id: entry.id,
                    parent_id: entry.parent_id,
                    link_type: entry.link_type,
                    link_ref: entry.link_ref,
                    url: entry.url,
                    sort_order: entry.sort_order,
                    translations: entry.translations.map((translation) => ({
                        ...translation,
                        caption:
                            entry.id === item.id
                                ? caption || null
                                : (translation.caption ?? null),
                    })),
                })),
            },
            { preserveScroll: true },
        );
    }

    function move(
        menu: Menu,
        parent: MenuItem | undefined,
        item: MenuItem,
        direction: -1 | 1,
    ) {
        const siblings = parent ? parent.children : menu.items;
        const currentIndex = siblings.findIndex(
            (candidate) => candidate.id === item.id,
        );
        const targetIndex = currentIndex + direction;

        if (targetIndex < 0 || targetIndex >= siblings.length) {
            return;
        }

        const updatedSiblings = siblings.map((candidate) => ({ ...candidate }));
        [updatedSiblings[currentIndex], updatedSiblings[targetIndex]] = [
            updatedSiblings[targetIndex],
            updatedSiblings[currentIndex],
        ];
        const reordered = updatedSiblings.map((candidate, index) => ({
            ...candidate,
            sort_order: index + 1,
        }));
        const items = parent
            ? menu.items.map((root) =>
                  root.id === parent.id
                      ? { ...root, children: reordered }
                      : root,
              )
            : reordered;

        syncMenuTree(menu, items);
    }

    /** Jadikan item tingkat utama sebagai sub-menu dari item tepat di atasnya. */
    function indentToPreviousSibling(menu: Menu, index: number) {
        if (index <= 0) {
            return;
        }

        const target = menu.items[index];

        // Menu mendukung 2 tingkat: item yang sudah punya sub-item tidak dijadikan sub-item lagi.
        if (!target || target.children.length > 0) {
            return;
        }

        const newParent = menu.items[index - 1];

        if (!newParent) {
            return;
        }

        const nextRoots = menu.items
            .filter((_, idx) => idx !== index)
            .map((root, idx) => {
                if (root.id === newParent.id) {
                    const nextChildren = [
                        ...root.children,
                        {
                            ...target,
                            parent_id: root.id,
                            sort_order: root.children.length + 1,
                        },
                    ];

                    return {
                        ...root,
                        sort_order: idx + 1,
                        children: nextChildren,
                    };
                }

                return { ...root, sort_order: idx + 1 };
            });

        syncMenuTree(menu, nextRoots);
    }

    /** Naikkan sub-item kembali menjadi menu tingkat utama tepat setelah induknya. */
    function outdentToRoot(menu: Menu, parent: MenuItem, child: MenuItem) {
        const nextRoots: MenuItem[] = [];

        for (const root of menu.items) {
            if (root.id === parent.id) {
                const remainingChildren = root.children
                    .filter((c) => c.id !== child.id)
                    .map((c, idx) => ({ ...c, sort_order: idx + 1 }));

                nextRoots.push({
                    ...root,
                    children: remainingChildren,
                });
                nextRoots.push({
                    ...child,
                    parent_id: null,
                    children: [],
                });
            } else {
                nextRoots.push(root);
            }
        }

        syncMenuTree(
            menu,
            nextRoots.map((r, idx) => ({ ...r, sort_order: idx + 1 })),
        );
    }

    function deleteItem(menu: Menu, item: MenuItem) {
        if (
            confirm(
                `Hapus item "${labelFor(item, languages)}" beserta sub-itemnya?`,
            )
        ) {
            router.delete(menusRoutes.items.destroy.url([menu.id, item.id]), {
                preserveScroll: true,
            });
        }
    }

    function deleteMenu(menu: Menu) {
        if (confirm(`Hapus menu "${menu.name}"?`)) {
            router.delete(menusRoutes.destroy.url(menu.id), {
                preserveScroll: true,
            });
        }
    }

    const activeMenu =
        typeof menuDialog === 'number'
            ? menus.find((menu) => menu.id === menuDialog)
            : undefined;

    return (
        <>
            <Head title="Navigasi Menu" />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            Navigasi Menu
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Atur susunan menu pada bagian atas (Header) dan
                            bawah (Footer) website. Gunakan tombol panah untuk
                            mengubah urutan atau menjadikan sub-menu.
                        </p>
                    </div>
                    <Button type="button" onClick={() => setMenuDialog('new')}>
                        <Plus className="size-4" aria-hidden="true" />
                        Tambah menu
                    </Button>
                </div>

                <div className="space-y-6">
                    {menus.map((menu) => (
                        <section
                            key={menu.id}
                            className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-lg font-semibold">
                                            {menu.name}
                                        </h2>
                                        <Badge variant="secondary">
                                            {LOCATION_LABELS[menu.location]}
                                        </Badge>
                                    </div>
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    <Button
                                        size="sm"
                                        onClick={() => setItemDialog({ menu })}
                                    >
                                        <Plus
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Tambah item
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setMenuDialog(menu.id)}
                                    >
                                        Ubah nama/lokasi
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => deleteMenu(menu)}
                                    >
                                        Hapus
                                    </Button>
                                </div>
                            </div>

                            {menu.items.length > 0 && (
                                <div
                                    aria-label={`Pratinjau ${menu.name}`}
                                    className="rounded-lg border bg-muted/40 px-4 py-2.5"
                                >
                                    <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                                        Pratinjau tampilan bar navigasi:
                                    </p>
                                    <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
                                        {menu.items.map((item) => (
                                            <span
                                                key={item.id}
                                                className="inline-flex items-center gap-1"
                                            >
                                                {labelFor(item, languages)}
                                                {item.children.length > 0 && (
                                                    <span className="text-xs text-muted-foreground">
                                                        ▾ (
                                                        {item.children.length})
                                                    </span>
                                                )}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {menu.items.length === 0 ? (
                                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                    Belum ada item pada menu ini. Klik "Tambah
                                    item" untuk menambahkan tautan halaman atau
                                    berita.
                                </p>
                            ) : (
                                <ol className="space-y-2.5">
                                    {menu.items.map((item, index) => (
                                        <li
                                            key={item.id}
                                            className="space-y-2 rounded-lg border p-3"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-medium">
                                                            {labelFor(
                                                                item,
                                                                languages,
                                                            )}
                                                        </p>
                                                        {item.isBrokenLink && (
                                                            <Badge
                                                                variant="destructive"
                                                                data-testid={`broken-link-${item.id}`}
                                                                className="gap-1"
                                                            >
                                                                <AlertTriangle
                                                                    className="size-3"
                                                                    aria-hidden="true"
                                                                />
                                                                Tautan rusak —
                                                                tujuan tidak
                                                                ditemukan
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        {
                                                            LINK_TYPE_LABELS[
                                                                item.link_type
                                                            ]
                                                        }{' '}
                                                        →{' '}
                                                        {resolveTargetLabel(
                                                            item,
                                                        )}
                                                    </p>
                                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                                        <Label
                                                            htmlFor={`caption-${item.id}`}
                                                            className="text-xs text-muted-foreground"
                                                        >
                                                            Sub-label
                                                        </Label>
                                                        <Input
                                                            id={`caption-${item.id}`}
                                                            data-testid={`menu-caption-${item.id}`}
                                                            defaultValue={
                                                                item
                                                                    .translations[0]
                                                                    ?.caption ??
                                                                ''
                                                            }
                                                            placeholder="Kosongkan bila tidak dipakai"
                                                            className="h-8 w-64 text-xs"
                                                            onBlur={(event) =>
                                                                saveCaption(
                                                                    menu,
                                                                    item,
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={index === 0}
                                                        aria-label={`Pindahkan ${labelFor(item, languages)} ke atas`}
                                                        onClick={() =>
                                                            move(
                                                                menu,
                                                                undefined,
                                                                item,
                                                                -1,
                                                            )
                                                        }
                                                    >
                                                        <ArrowUp
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Naik
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={
                                                            index ===
                                                            menu.items.length -
                                                                1
                                                        }
                                                        aria-label={`Pindahkan ${labelFor(item, languages)} ke bawah`}
                                                        onClick={() =>
                                                            move(
                                                                menu,
                                                                undefined,
                                                                item,
                                                                1,
                                                            )
                                                        }
                                                    >
                                                        <ArrowDown
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Turun
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={
                                                            index === 0 ||
                                                            item.children
                                                                .length > 0
                                                        }
                                                        aria-label={`Jadikan ${labelFor(item, languages)} sebagai sub-menu`}
                                                        title="Jadikan sub-menu di bawah item sebelumnya"
                                                        onClick={() =>
                                                            indentToPreviousSibling(
                                                                menu,
                                                                index,
                                                            )
                                                        }
                                                    >
                                                        <ArrowRight
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Sub-menu
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setItemDialog({
                                                                menu,
                                                                parent: item,
                                                            })
                                                        }
                                                    >
                                                        + Sub-item
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={() =>
                                                            deleteItem(
                                                                menu,
                                                                item,
                                                            )
                                                        }
                                                    >
                                                        Hapus
                                                    </Button>
                                                </div>
                                            </div>

                                            {item.children.length > 0 && (
                                                <ol className="mt-2 space-y-1.5 border-l-2 pl-4">
                                                    {item.children.map(
                                                        (child, childIndex) => (
                                                            <li
                                                                key={child.id}
                                                                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 p-2"
                                                            >
                                                                <div>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-sm font-medium">
                                                                            {labelFor(
                                                                                child,
                                                                                languages,
                                                                            )}
                                                                        </span>
                                                                        {child.isBrokenLink && (
                                                                            <Badge
                                                                                variant="destructive"
                                                                                data-testid={`broken-link-${child.id}`}
                                                                            >
                                                                                Tautan
                                                                                rusak
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-xs text-muted-foreground">
                                                                        {
                                                                            LINK_TYPE_LABELS[
                                                                                child
                                                                                    .link_type
                                                                            ]
                                                                        }{' '}
                                                                        →{' '}
                                                                        {resolveTargetLabel(
                                                                            child,
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        disabled={
                                                                            childIndex ===
                                                                            0
                                                                        }
                                                                        aria-label={`Naikkan sub-menu ${labelFor(child, languages)}`}
                                                                        onClick={() =>
                                                                            move(
                                                                                menu,
                                                                                item,
                                                                                child,
                                                                                -1,
                                                                            )
                                                                        }
                                                                    >
                                                                        <ArrowUp
                                                                            className="size-3.5"
                                                                            aria-hidden="true"
                                                                        />
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        disabled={
                                                                            childIndex ===
                                                                            item
                                                                                .children
                                                                                .length -
                                                                                1
                                                                        }
                                                                        aria-label={`Turunkan sub-menu ${labelFor(child, languages)}`}
                                                                        onClick={() =>
                                                                            move(
                                                                                menu,
                                                                                item,
                                                                                child,
                                                                                1,
                                                                            )
                                                                        }
                                                                    >
                                                                        <ArrowDown
                                                                            className="size-3.5"
                                                                            aria-hidden="true"
                                                                        />
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        aria-label={`Jadikan ${labelFor(child, languages)} menu utama`}
                                                                        title="Keluarkan menjadi menu tingkat utama"
                                                                        onClick={() =>
                                                                            outdentToRoot(
                                                                                menu,
                                                                                item,
                                                                                child,
                                                                            )
                                                                        }
                                                                    >
                                                                        <ArrowLeft
                                                                            className="size-3.5"
                                                                            aria-hidden="true"
                                                                        />
                                                                        Menu
                                                                        utama
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="destructive"
                                                                        onClick={() =>
                                                                            deleteItem(
                                                                                menu,
                                                                                child,
                                                                            )
                                                                        }
                                                                    >
                                                                        Hapus
                                                                    </Button>
                                                                </div>
                                                            </li>
                                                        ),
                                                    )}
                                                </ol>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    ))}
                </div>
            </div>

            {menuDialog !== null && (
                <MenuDialog
                    menu={activeMenu}
                    onClose={() => setMenuDialog(null)}
                />
            )}
            {itemDialog !== null && (
                <ItemDialog
                    menu={itemDialog.menu}
                    parent={itemDialog.parent}
                    languages={languages}
                    pageOptions={pageOptions}
                    contentTypeOptions={contentTypeOptions}
                    postOptions={postOptions}
                    onClose={() => setItemDialog(null)}
                />
            )}
        </>
    );
}

MenusIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Navigasi Menu', href: menusIndex() },
    ],
};
