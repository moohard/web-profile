import { Head, router, useForm } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes/admin';
import widgetsRoutes, { index as widgetsIndex } from '@/routes/admin/widgets';

type Translation = {
    language_id: number;
    language_code?: string | null;
    title: string;
    content: string;
};

type Target = {
    target_type: string;
    target_ref: string;
};

type Placement = {
    id?: number;
    position: string;
    scope: string;
    sort_order: number;
    targets: Target[];
};

type WidgetConfig = {
    menu_location?: string;
    content_type_id?: number | string;
    limit?: number | string;
};

type WidgetItem = {
    id: number;
    type: string;
    config: WidgetConfig | null;
    is_active: boolean;
    translations: Translation[];
    placements: Placement[];
};

type Language = {
    id: number;
    code: string;
    name: string;
};

type Option = {
    value: string;
    label: string;
};

type TypeOption = Option & { usesHtmlContent: boolean };
type ContentTypeOption = { id: number; name: string };
type PageTargetOption = { id: string; title: string };
type PostTargetOption = { id: string; title: string; typeName: string };

type WidgetForm = {
    type: string;
    config: WidgetConfig;
    is_active: boolean;
    translations: Translation[];
    placements: Placement[];
};

const TARGET_TYPE_LABELS: Record<string, string> = {
    Page: 'Halaman Profil',
    ContentArchive: 'Daftar Jenis Konten',
    ContentSingle: 'Satu Berita / Artikel',
};

const POSITION_HINTS: Record<string, string> = {
    Sidebar: 'Kolom samping pada halaman profil yang mengaktifkan sidebar.',
    Footer: 'Bagian bawah website pada seluruh atau sebagian halaman.',
    Header: 'Area atas halaman publik.',
};

function emptyForm(
    languages: Language[],
    defaultPosition: string,
    defaultScope: string,
    defaultType: string,
): WidgetForm {
    return {
        type: defaultType,
        config: {},
        is_active: true,
        translations: languages.map((language) => ({
            language_id: language.id,
            title: '',
            content: '',
        })),
        placements: [
            {
                position: defaultPosition,
                scope: defaultScope,
                sort_order: 0,
                targets: [],
            },
        ],
    };
}

export default function WidgetsIndex({
    widgets,
    languages,
    positions,
    scopes,
    targetTypes,
    types,
    contentTypes,
    pageTargets = [],
    postTargets = [],
}: {
    widgets: WidgetItem[];
    languages: Language[];
    positions: Option[];
    scopes: Option[];
    targetTypes: string[];
    types: TypeOption[];
    contentTypes: ContentTypeOption[];
    pageTargets?: PageTargetOption[];
    postTargets?: PostTargetOption[];
}) {
    const [editingId, setEditingId] = useState<number | null>(null);
    const [advancedOpen, setAdvancedOpen] = useState(false);
    const defaultType = types[0]?.value ?? 'HtmlWidget';
    const form = useForm<WidgetForm>(
        emptyForm(
            languages,
            positions[0]?.value ?? 'Sidebar',
            scopes[0]?.value ?? 'All',
            defaultType,
        ),
    );
    const selectedType = types.find((type) => type.value === form.data.type);
    const usesHtmlContent = selectedType?.usesHtmlContent ?? true;
    const primaryPlacement = form.data.placements[0] ?? {
        position: positions[0]?.value ?? 'Sidebar',
        scope: 'All',
        sort_order: 0,
        targets: [],
    };

    function resetForm() {
        setEditingId(null);
        setAdvancedOpen(false);
        form.setData(
            emptyForm(
                languages,
                positions[0]?.value ?? 'Sidebar',
                scopes[0]?.value ?? 'All',
                defaultType,
            ),
        );
        form.clearErrors();
    }

    function edit(widget: WidgetItem) {
        setEditingId(widget.id);
        setAdvancedOpen(
            widget.placements.length > 1 ||
                widget.placements.some((p) => p.scope === 'Except'),
        );
        form.setData({
            type: widget.type,
            config: widget.config ?? {},
            is_active: widget.is_active,
            translations: languages.map((language) => {
                const translation = widget.translations.find(
                    (item) => item.language_id === language.id,
                );

                return {
                    language_id: language.id,
                    title: translation?.title ?? '',
                    content: translation?.content ?? '',
                };
            }),
            placements:
                widget.placements.length > 0
                    ? widget.placements.map(
                          ({ position, scope, sort_order, targets }) => ({
                              position,
                              scope,
                              sort_order,
                              targets: targets.map((target) => ({ ...target })),
                          }),
                      )
                    : [
                          {
                              position: positions[0]?.value ?? 'Sidebar',
                              scope: 'All',
                              sort_order: 0,
                              targets: [],
                          },
                      ],
        });
        form.clearErrors();
    }

    function submit(event: { preventDefault(): void }) {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: resetForm };

        if (editingId !== null) {
            form.put(widgetsRoutes.update.url(editingId), options);

            return;
        }

        form.post(widgetsRoutes.store.url(), options);
    }

    function updateTranslation(
        index: number,
        field: 'title' | 'content',
        value: string,
    ) {
        form.setData(
            'translations',
            form.data.translations.map((translation, translationIndex) =>
                translationIndex === index
                    ? { ...translation, [field]: value }
                    : translation,
            ),
        );
    }

    function updatePlacement(
        index: number,
        field: 'position' | 'scope' | 'sort_order',
        value: string,
    ) {
        form.setData(
            'placements',
            form.data.placements.map((placement, placementIndex) =>
                placementIndex === index
                    ? {
                          ...placement,
                          [field]:
                              field === 'sort_order' ? Number(value) : value,
                          targets:
                              field === 'scope' && value === 'All'
                                  ? []
                                  : field === 'scope' &&
                                      value !== 'All' &&
                                      placement.targets.length === 0
                                    ? [
                                          {
                                              target_type:
                                                  targetTypes[0] ?? 'Page',
                                              target_ref:
                                                  pageTargets[0]?.id ?? '',
                                          },
                                      ]
                                    : placement.targets,
                      }
                    : placement,
            ),
        );
    }

    function addPlacement() {
        form.setData('placements', [
            ...form.data.placements,
            {
                position: positions[0]?.value ?? 'Sidebar',
                scope: scopes[0]?.value ?? 'All',
                sort_order: 0,
                targets: [],
            },
        ]);
    }

    function removePlacement(index: number) {
        if (form.data.placements.length <= 1) {
            return;
        }

        form.setData(
            'placements',
            form.data.placements.filter(
                (_, placementIndex) => placementIndex !== index,
            ),
        );
    }

    function addTarget(placementIndex: number) {
        form.setData(
            'placements',
            form.data.placements.map((placement, index) =>
                index === placementIndex
                    ? {
                          ...placement,
                          targets: [
                              ...placement.targets,
                              {
                                  target_type: targetTypes[0] ?? 'Page',
                                  target_ref: pageTargets[0]?.id ?? '',
                              },
                          ],
                      }
                    : placement,
            ),
        );
    }

    function updateTarget(
        placementIndex: number,
        targetIndex: number,
        field: keyof Target,
        value: string,
    ) {
        form.setData(
            'placements',
            form.data.placements.map((placement, index) =>
                index === placementIndex
                    ? {
                          ...placement,
                          targets: placement.targets.map((target, tIdx) => {
                              if (tIdx !== targetIndex) {
                                  return target;
                              }

                              if (field === 'target_type') {
                                  const firstRef =
                                      value === 'Page'
                                          ? (pageTargets[0]?.id ?? '')
                                          : value === 'ContentArchive'
                                            ? String(contentTypes[0]?.id ?? '')
                                            : (postTargets[0]?.id ?? '');

                                  return {
                                      target_type: value,
                                      target_ref: firstRef,
                                  };
                              }

                              return { ...target, [field]: value };
                          }),
                      }
                    : placement,
            ),
        );
    }

    function removeTarget(placementIndex: number, targetIndex: number) {
        form.setData(
            'placements',
            form.data.placements.map((placement, index) =>
                index === placementIndex
                    ? {
                          ...placement,
                          targets: placement.targets.filter(
                              (_, idx) => idx !== targetIndex,
                          ),
                      }
                    : placement,
            ),
        );
    }

    function optionsForTargetType(
        targetType: string,
    ): { value: string; label: string }[] {
        if (targetType === 'Page') {
            return pageTargets.map((p) => ({
                value: p.id,
                label: p.title,
            }));
        }

        if (targetType === 'ContentArchive') {
            return contentTypes.map((c) => ({
                value: String(c.id),
                label: c.name,
            }));
        }

        return postTargets.map((p) => ({
            value: p.id,
            label: p.typeName ? `${p.title} (${p.typeName})` : p.title,
        }));
    }

    function destroy(widget: WidgetItem) {
        if (
            !window.confirm(
                'Hapus blok widget ini? Tindakan ini tidak dapat dibatalkan.',
            )
        ) {
            return;
        }

        router.delete(widgetsRoutes.destroy.url(widget.id), {
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="Tata Letak & Widget" />
            <div className="space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-semibold">
                        Tata Letak & Widget
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Tambahkan blok informasi tambahan (seperti kontak,
                        berita terbaru, atau tautan sosial) pada kolom samping
                        maupun bagian bawah website.
                    </p>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>
                            {editingId === null
                                ? 'Tambah blok widget'
                                : 'Ubah blok widget'}
                        </CardTitle>
                        <CardDescription>
                            Pilih jenis blok, lokasi tampil, dan halaman yang
                            dituju tanpa perlu memasukkan ID database.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-6">
                            <div className="grid gap-4 md:grid-cols-2">
                                <label className="space-y-1 text-sm">
                                    <span className="font-medium">
                                        1. Pilih jenis blok
                                    </span>
                                    <select
                                        data-testid="widget-type-select"
                                        value={form.data.type}
                                        onChange={(event) =>
                                            form.setData({
                                                ...form.data,
                                                type: event.target.value,
                                                config: {},
                                            })
                                        }
                                        className="w-full rounded-md border border-input bg-background px-3 py-2"
                                    >
                                        {types.map((type) => (
                                            <option
                                                key={type.value}
                                                value={type.value}
                                            >
                                                {type.label}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError message={form.errors.type} />
                                </label>

                                {form.data.type === 'MenuWidget' && (
                                    <label className="space-y-1 text-sm">
                                        <span className="font-medium">
                                            Sumber menu yang ditampilkan
                                        </span>
                                        <select
                                            data-testid="widget-menu-location"
                                            value={
                                                form.data.config
                                                    .menu_location ?? 'Footer'
                                            }
                                            onChange={(event) =>
                                                form.setData('config', {
                                                    ...form.data.config,
                                                    menu_location:
                                                        event.target.value,
                                                })
                                            }
                                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                                        >
                                            <option value="Header">
                                                Navigasi Atas (Header)
                                            </option>
                                            <option value="Footer">
                                                Navigasi Bawah (Footer)
                                            </option>
                                        </select>
                                    </label>
                                )}

                                {form.data.type === 'LatestPostsWidget' && (
                                    <>
                                        <label className="space-y-1 text-sm">
                                            <span className="font-medium">
                                                Jenis konten yang ditampilkan
                                            </span>
                                            <select
                                                data-testid="widget-content-type"
                                                value={
                                                    form.data.config
                                                        .content_type_id ?? ''
                                                }
                                                onChange={(event) =>
                                                    form.setData('config', {
                                                        ...form.data.config,
                                                        content_type_id:
                                                            event.target
                                                                .value === ''
                                                                ? undefined
                                                                : Number(
                                                                      event
                                                                          .target
                                                                          .value,
                                                                  ),
                                                    })
                                                }
                                                className="w-full rounded-md border border-input bg-background px-3 py-2"
                                            >
                                                <option value="">
                                                    Semua jenis konten
                                                </option>
                                                {contentTypes.map(
                                                    (contentType) => (
                                                        <option
                                                            key={contentType.id}
                                                            value={
                                                                contentType.id
                                                            }
                                                        >
                                                            {contentType.name}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </label>
                                        <label className="space-y-1 text-sm">
                                            <span className="font-medium">
                                                Jumlah item maksimal
                                            </span>
                                            <Input
                                                type="number"
                                                min="1"
                                                max="12"
                                                data-testid="widget-limit"
                                                value={
                                                    form.data.config.limit ?? 5
                                                }
                                                onChange={(event) =>
                                                    form.setData('config', {
                                                        ...form.data.config,
                                                        limit: Number(
                                                            event.target.value,
                                                        ),
                                                    })
                                                }
                                            />
                                        </label>
                                    </>
                                )}
                            </div>

                            {/* Pilihan lokasi visual sederhana */}
                            <div className="space-y-2">
                                <p className="text-sm font-medium">
                                    2. Pilih lokasi tampil di website
                                </p>
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    {positions.map((pos) => {
                                        const selected =
                                            primaryPlacement.position ===
                                            pos.value;

                                        return (
                                            <button
                                                key={pos.value}
                                                type="button"
                                                onClick={() =>
                                                    updatePlacement(
                                                        0,
                                                        'position',
                                                        pos.value,
                                                    )
                                                }
                                                className={`rounded-lg border p-3 text-left transition ${
                                                    selected
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'hover:border-foreground/30'
                                                }`}
                                            >
                                                <p className="text-sm font-semibold">
                                                    {pos.label}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {POSITION_HINTS[
                                                        pos.value
                                                    ] ??
                                                        `Tampilkan blok pada area ${pos.label}`}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Pilihan halaman tujuan tanpa ID mentah */}
                            <div className="space-y-3 rounded-lg border p-4">
                                <p className="text-sm font-medium">
                                    3. Tampilkan pada halaman mana?
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            primaryPlacement.scope === 'All'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() =>
                                            updatePlacement(0, 'scope', 'All')
                                        }
                                    >
                                        Semua halaman
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            primaryPlacement.scope === 'Only'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() =>
                                            updatePlacement(0, 'scope', 'Only')
                                        }
                                    >
                                        Hanya halaman tertentu
                                    </Button>
                                </div>
                                <InputError
                                    message={
                                        (
                                            form.errors as Record<
                                                string,
                                                string | undefined
                                            >
                                        )['placements.0.scope'] ??
                                        (
                                            form.errors as Record<
                                                string,
                                                string | undefined
                                            >
                                        )['placements.0.targets']
                                    }
                                />

                                {primaryPlacement.scope !== 'All' && (
                                    <div className="space-y-2 pt-2">
                                        {primaryPlacement.targets.map(
                                            (target, targetIndex) => {
                                                const targetOpts =
                                                    optionsForTargetType(
                                                        target.target_type,
                                                    );

                                                return (
                                                    <div
                                                        key={targetIndex}
                                                        className="grid gap-2 md:grid-cols-[1fr_1.5fr_auto]"
                                                    >
                                                        <select
                                                            aria-label="Jenis halaman tujuan"
                                                            value={
                                                                target.target_type
                                                            }
                                                            onChange={(e) =>
                                                                updateTarget(
                                                                    0,
                                                                    targetIndex,
                                                                    'target_type',
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                        >
                                                            {targetTypes.map(
                                                                (tType) => (
                                                                    <option
                                                                        key={
                                                                            tType
                                                                        }
                                                                        value={
                                                                            tType
                                                                        }
                                                                    >
                                                                        {TARGET_TYPE_LABELS[
                                                                            tType
                                                                        ] ??
                                                                            tType}
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>

                                                        <select
                                                            aria-label="Pilih judul halaman atau konten"
                                                            value={
                                                                target.target_ref
                                                            }
                                                            onChange={(e) =>
                                                                updateTarget(
                                                                    0,
                                                                    targetIndex,
                                                                    'target_ref',
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                        >
                                                            <option value="">
                                                                -- Pilih judul
                                                                --
                                                            </option>
                                                            {targetOpts.map(
                                                                (opt) => (
                                                                    <option
                                                                        key={
                                                                            opt.value
                                                                        }
                                                                        value={
                                                                            opt.value
                                                                        }
                                                                    >
                                                                        {
                                                                            opt.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>

                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() =>
                                                                removeTarget(
                                                                    0,
                                                                    targetIndex,
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </Button>
                                                    </div>
                                                );
                                            },
                                        )}
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => addTarget(0)}
                                        >
                                            + Tambah halaman tujuan lain
                                        </Button>
                                    </div>
                                )}
                            </div>

                            {/* Judul & konten terjemahan widget */}
                            <div className="space-y-4">
                                <h2 className="text-sm font-medium">
                                    4. Judul & isi blok per bahasa
                                </h2>
                                {languages.map((language, index) => (
                                    <div
                                        key={language.id}
                                        className="grid gap-3 rounded-md border p-4"
                                    >
                                        <p className="text-sm font-medium">
                                            {language.name} (
                                            {language.code.toUpperCase()})
                                        </p>
                                        <div className="space-y-1">
                                            <Label
                                                htmlFor={`widget-title-${language.id}`}
                                            >
                                                Judul blok
                                            </Label>
                                            <Input
                                                id={`widget-title-${language.id}`}
                                                value={
                                                    form.data.translations[
                                                        index
                                                    ]?.title ?? ''
                                                }
                                                onChange={(event) =>
                                                    updateTranslation(
                                                        index,
                                                        'title',
                                                        event.target.value,
                                                    )
                                                }
                                                maxLength={255}
                                            />
                                            <InputError
                                                message={
                                                    (
                                                        form.errors as Record<
                                                            string,
                                                            string | undefined
                                                        >
                                                    )[
                                                        `translations.${index}.title`
                                                    ]
                                                }
                                            />
                                        </div>
                                        {usesHtmlContent && (
                                            <div className="space-y-1">
                                                <Label
                                                    htmlFor={`widget-content-${language.id}`}
                                                >
                                                    Isi teks / HTML
                                                </Label>
                                                <textarea
                                                    id={`widget-content-${language.id}`}
                                                    value={
                                                        form.data.translations[
                                                            index
                                                        ]?.content ?? ''
                                                    }
                                                    onChange={(event) =>
                                                        updateTranslation(
                                                            index,
                                                            'content',
                                                            event.target.value,
                                                        )
                                                    }
                                                    rows={4}
                                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="flex items-center gap-3">
                                <input
                                    id="widget-active"
                                    type="checkbox"
                                    checked={form.data.is_active}
                                    onChange={(event) =>
                                        form.setData(
                                            'is_active',
                                            event.target.checked,
                                        )
                                    }
                                />
                                <Label htmlFor="widget-active">
                                    Tampilkan widget ini di website publik
                                </Label>
                            </div>

                            {/* Panel Lanjutan untuk aturan multi-placement & pengecualian */}
                            <Collapsible
                                open={advancedOpen}
                                onOpenChange={setAdvancedOpen}
                                className="rounded-lg border p-3"
                            >
                                <CollapsibleTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="w-full justify-between"
                                    >
                                        <span>
                                            Lanjutan: Aturan urutan,
                                            multi-lokasi, atau kecualikan
                                            halaman
                                        </span>
                                        <ChevronDown
                                            className={`size-4 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent className="space-y-4 pt-3">
                                    {form.data.placements.map(
                                        (placement, placementIndex) => (
                                            <div
                                                key={placementIndex}
                                                className="space-y-3 rounded-md border p-3"
                                            >
                                                <div className="grid gap-3 md:grid-cols-3">
                                                    <label className="space-y-1 text-xs">
                                                        <span>Lokasi</span>
                                                        <select
                                                            value={
                                                                placement.position
                                                            }
                                                            onChange={(event) =>
                                                                updatePlacement(
                                                                    placementIndex,
                                                                    'position',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                                                        >
                                                            {positions.map(
                                                                (pos) => (
                                                                    <option
                                                                        key={
                                                                            pos.value
                                                                        }
                                                                        value={
                                                                            pos.value
                                                                        }
                                                                    >
                                                                        {
                                                                            pos.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                    </label>
                                                    <label className="space-y-1 text-xs">
                                                        <span>
                                                            Aturan cakupan
                                                        </span>
                                                        <select
                                                            value={
                                                                placement.scope
                                                            }
                                                            onChange={(event) =>
                                                                updatePlacement(
                                                                    placementIndex,
                                                                    'scope',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                                                        >
                                                            {scopes.map(
                                                                (sc) => (
                                                                    <option
                                                                        key={
                                                                            sc.value
                                                                        }
                                                                        value={
                                                                            sc.value
                                                                        }
                                                                    >
                                                                        {
                                                                            sc.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                    </label>
                                                    <label className="space-y-1 text-xs">
                                                        <span>
                                                            Urutan tampil
                                                        </span>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            value={
                                                                placement.sort_order
                                                            }
                                                            onChange={(event) =>
                                                                updatePlacement(
                                                                    placementIndex,
                                                                    'sort_order',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                        />
                                                    </label>
                                                </div>
                                                {form.data.placements.length >
                                                    1 && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            removePlacement(
                                                                placementIndex,
                                                            )
                                                        }
                                                    >
                                                        Hapus penempatan ini
                                                    </Button>
                                                )}
                                            </div>
                                        ),
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={addPlacement}
                                    >
                                        + Tambah lokasi penempatan tambahan
                                    </Button>
                                </CollapsibleContent>
                            </Collapsible>

                            <div className="flex gap-2">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Menyimpan…'
                                        : editingId === null
                                          ? 'Simpan widget'
                                          : 'Perbarui widget'}
                                </Button>
                                {editingId !== null && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={resetForm}
                                    >
                                        Batal ubah
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <div className="space-y-3">
                    <h2 className="text-lg font-semibold">
                        Daftar Widget Tersimpan
                    </h2>
                    {widgets.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            Belum ada widget yang dibuat.
                        </p>
                    ) : (
                        <div className="grid gap-3 md:grid-cols-2">
                            {widgets.map((widget) => {
                                const typeLabel =
                                    types.find((t) => t.value === widget.type)
                                        ?.label ?? widget.type;

                                return (
                                    <Card key={widget.id}>
                                        <CardContent className="flex items-start justify-between gap-3 p-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <p className="font-semibold">
                                                        {widget.translations[0]
                                                            ?.title ||
                                                            '(Tanpa judul)'}
                                                    </p>
                                                    <Badge
                                                        variant={
                                                            widget.is_active
                                                                ? 'default'
                                                                : 'secondary'
                                                        }
                                                    >
                                                        {widget.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Jenis: {typeLabel} · Lokasi:{' '}
                                                    {widget.placements
                                                        .map((p) => p.position)
                                                        .join(', ')}
                                                </p>
                                            </div>
                                            <div className="flex gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => edit(widget)}
                                                >
                                                    Ubah
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        destroy(widget)
                                                    }
                                                >
                                                    Hapus
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

WidgetsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Tata Letak & Widget', href: widgetsIndex() },
    ],
};
