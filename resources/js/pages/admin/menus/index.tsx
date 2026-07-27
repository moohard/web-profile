import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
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
                        {menu ? 'Ubah menu' : 'Tambah menu'}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1">
                        <Label htmlFor="menu-name">Nama</Label>
                        <Input
                            id="menu-name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="menu-location">Lokasi</Label>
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
                                <SelectItem value="Header">Header</SelectItem>
                                <SelectItem value="Footer">Footer</SelectItem>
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
        link_type: 'Url',
        link_ref: '',
        url: '',
        sort_order: parent ? parent.children.length + 1 : menu.items.length + 1,
        caption: '',
        translations: translationValues(languages),
    });
    const [activeLanguageId, setActiveLanguageId] = useState<number>(
        languages[0]?.id ?? 0,
    );

    const errorsAt = form.errors as Record<string, string | undefined>;
    const translationErrors: Record<number, string | undefined> = {};
    languages.forEach((language, index) => {
        translationErrors[language.id] = errorsAt[`translations.${index}.label`];
    });

    // Bila validasi gagal pada bahasa yang sedang TIDAK aktif, loncat otomatis
    // ke tab tersebut supaya error tidak "diam-diam" tersembunyi di tab lain.
    // Error "bahasa default wajib diisi" dari backend memakai key generik
    // `translations` (bukan per-index) — karena bahasa default yang kosong
    // sudah dibuang dari payload oleh transform() sebelum submit, sehingga
    // tidak ada index array untuk dirujuk. Jadi khusus error ini, arahkan ke
    // tab bahasa default secara eksplisit.
    useEffect(() => {
        const erroredLanguage = languages.find(
            (lang) => translationErrors[lang.id] !== undefined,
        );

        if (erroredLanguage && erroredLanguage.id !== activeLanguageId) {
            setActiveLanguageId(erroredLanguage.id);
        } else if (
            errorsAt.translations !== undefined &&
            languages[0] &&
            languages[0].id !== activeLanguageId
        ) {
            setActiveLanguageId(languages[0].id);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.errors]);

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            link_ref: data.link_type === 'Url' ? null : data.link_ref || null,
            url: data.link_type === 'Url' ? data.url || null : null,
            translations: languages
                .filter(
                    (language) =>
                        data.translations[language.id]?.trim() !== '',
                )
                .map((language) => ({
                    language_id: language.id,
                    label: data.translations[language.id] ?? '',
                    caption: data.caption || null,
                })),
        }));
        form.post(menusRoutes.items.store.url(menu.id), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    }

    const targetOptions: { value: string; label: string }[] =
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

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {parent
                            ? `Tambah sub-item untuk ${labelFor(parent, languages)}`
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
                            Sub-label (tampil sebagai pita emas di bawah menu)
                        </Label>
                        <Input
                            id="item-caption"
                            data-testid="menu-item-caption"
                            value={form.data.caption}
                            onChange={(event) =>
                                form.setData('caption', event.target.value)
                            }
                            placeholder="Mis. Prosedur & Bantuan Hukum"
                        />
                        <InputError message={form.errors.caption} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="link-type">Jenis tautan</Label>
                        <Select
                            value={form.data.link_type}
                            onValueChange={(value: MenuItem['link_type']) => {
                                form.setData('link_type', value);
                                form.setData('link_ref', '');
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
                                <SelectItem value="Page">Halaman</SelectItem>
                                <SelectItem value="ContentArchive">
                                    Arsip konten
                                </SelectItem>
                                <SelectItem value="ContentSingle">
                                    Konten tunggal
                                </SelectItem>
                                <SelectItem value="Url">URL</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {form.data.link_type === 'Url' ? (
                        <div className="space-y-1">
                            <Label htmlFor="item-url">URL</Label>
                            <Input
                                id="item-url"
                                value={form.data.url}
                                onChange={(event) =>
                                    form.setData('url', event.target.value)
                                }
                                placeholder="/tujuan"
                            />
                            <InputError message={form.errors.url} />
                        </div>
                    ) : (
                        <div className="space-y-1">
                            <Label htmlFor="link-ref">Target</Label>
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
                                    <SelectValue placeholder="Pilih target" />
                                </SelectTrigger>
                                <SelectContent>
                                    {targetOptions.length === 0 ? (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                            Tidak ada opsi tersedia.
                                        </div>
                                    ) : (
                                        targetOptions.map((option) => (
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
                            {form.processing ? 'Menyimpan…' : 'Tambah'}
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

    function saveOrder(menu: Menu, reorderedItems: MenuItem[]) {
        router.put(
            menusRoutes.items.sync.url(menu.id),
            {
                items: flattenedItems(reorderedItems).map((item) => ({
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

        saveOrder(menu, items);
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
            <Head title="Menu" />
            <div className="space-y-6 p-6">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Menu</h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola navigasi Header dan Footer hingga dua
                            tingkat.
                        </p>
                    </div>
                    <Button type="button" onClick={() => setMenuDialog('new')}>
                        Tambah menu
                    </Button>
                </div>
                <div className="space-y-4">
                    {menus.map((menu) => (
                        <section
                            key={menu.id}
                            className="rounded-lg border bg-card p-4 shadow-sm"
                        >
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <h2 className="font-semibold">
                                        {menu.name}
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        {menu.location}
                                    </p>
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setItemDialog({ menu })}
                                    >
                                        Tambah item
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setMenuDialog(menu.id)}
                                    >
                                        Ubah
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
                            <ol className="mt-4 space-y-2">
                                {menu.items.map((item, index) => (
                                    <li
                                        key={item.id}
                                        className="rounded-md border p-3"
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <p className="font-medium">
                                                    {labelFor(item, languages)}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.link_type} ·{' '}
                                                    {item.link_type === 'Url'
                                                        ? item.url
                                                        : item.link_ref}
                                                </p>
                                                <div className="mt-2 flex items-center gap-2">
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
                                                                ?.caption ?? ''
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
                                            <div className="flex gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={index === 0}
                                                    onClick={() =>
                                                        move(
                                                            menu,
                                                            undefined,
                                                            item,
                                                            -1,
                                                        )
                                                    }
                                                >
                                                    Naik
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={
                                                        index ===
                                                        menu.items.length - 1
                                                    }
                                                    onClick={() =>
                                                        move(
                                                            menu,
                                                            undefined,
                                                            item,
                                                            1,
                                                        )
                                                    }
                                                >
                                                    Turun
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
                                                    Tambah sub-item
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="destructive"
                                                    data-testid={`menu-item-delete-${item.id}`}
                                                    onClick={() =>
                                                        deleteItem(menu, item)
                                                    }
                                                >
                                                    Hapus
                                                </Button>
                                            </div>
                                        </div>
                                        {item.children.length > 0 && (
                                            <ol className="mt-3 space-y-2 border-l pl-4">
                                                {item.children.map(
                                                    (child, childIndex) => (
                                                        <li
                                                            key={child.id}
                                                            className="flex items-center justify-between gap-3 rounded-md bg-muted/40 p-2"
                                                        >
                                                            <div>
                                                                <p className="font-medium">
                                                                    {labelFor(
                                                                        child,
                                                                        languages,
                                                                    )}
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {
                                                                        child.link_type
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {child.link_type ===
                                                                    'Url'
                                                                        ? child.url
                                                                        : child.link_ref}
                                                                </p>
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={
                                                                        childIndex ===
                                                                        0
                                                                    }
                                                                    onClick={() =>
                                                                        move(
                                                                            menu,
                                                                            item,
                                                                            child,
                                                                            -1,
                                                                        )
                                                                    }
                                                                >
                                                                    Naik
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
                                                                    onClick={() =>
                                                                        move(
                                                                            menu,
                                                                            item,
                                                                            child,
                                                                            1,
                                                                        )
                                                                    }
                                                                >
                                                                    Turun
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    data-testid={`menu-item-delete-${child.id}`}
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
        { title: 'Menu', href: menusIndex() },
    ],
};
