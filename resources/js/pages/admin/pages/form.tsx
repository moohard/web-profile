import { Head, useForm, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AdvancedPanel } from '@/components/admin/advanced-panel';
import { AiSuggestButton } from '@/components/admin/ai-suggest-button';
import { AutosaveBanner } from '@/components/admin/autosave-banner';
import { EditorSaveStatus } from '@/components/admin/editor-save-status';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { PagePreviewDialog } from '@/components/admin/page-preview-dialog';
import { PublishBox } from '@/components/admin/publish-box';
import { RevisionHistoryDialog } from '@/components/admin/revision-history-dialog';
import { RichTextEditor } from '@/components/admin/rich-text-editor';
import { UnsavedChangesDialog } from '@/components/admin/unsaved-changes-dialog';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { buildAutosaveKey, useLocalAutosave } from '@/hooks/use-local-autosave';
import { useLockRejection } from '@/hooks/use-lock-rejection';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import {
    reconcileSnapshotTranslations,
    resolveSnapshotLockVersion,
} from '@/lib/autosave-restore';
import { resolveRovingIndex } from '@/lib/keyboard-nav';
import {
    buildLanguageTabErrors,
    erroredLanguageId,
    translationFieldError,
} from '@/lib/translation-errors';
import { dashboard } from '@/routes/admin';
import * as aiRoutes from '@/routes/admin/ai';
import pagesRoutes, { index as pagesIndex } from '@/routes/admin/pages';

type TemplateOption = {
    key: string;
    label: string;
};

type PageTranslationData = {
    language_id: number;
    title: string;
    slug: string;
    content: string;
    hero_heading: string | null;
    hero_subheading: string | null;
    hero_cta_text: string | null;
    hero_cta_link: string | null;
    status: string;
    meta_title: string | null;
    meta_description: string | null;
};

type PageData = {
    id: number;
    updated_at: string | null;
    lock_version: number;
    mode: 'Code' | 'Template';
    template_key: string;
    hero_enabled: boolean;
    hero_image: string | null;
    sidebar_enabled: boolean;
    /** Keyed by kode bahasa (mis. 'id', 'en') — bukan language_id. */
    translations: Record<string, PageTranslationData>;
};

type TranslationFormState = {
    language_id: number;
    title: string;
    slug: string;
    content: string;
    hero_heading: string;
    hero_subheading: string;
    hero_cta_text: string;
    hero_cta_link: string;
    status: 'Draft' | 'Published';
    meta_title: string;
    meta_description: string;
};

type PageFormData = {
    /**
     * Token optimistic locking. Null berarti tak diketahui (restore dari
     * snapshot lama) — backend menolak sampai rebase/buang eksplisit.
     */
    lock_version: number | null;
    mode: 'Code' | 'Template';
    template_key: string;
    hero_enabled: boolean;
    hero_image: string;
    sidebar_enabled: boolean;
    translations: Record<number, TranslationFormState>;
};

/** Slugify ringan tanpa dependensi tambahan — dipakai untuk auto-slug dari judul. */
function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
}

/** Validasi struktur satu terjemahan dari snapshot autosave. */
function isSnapshotTranslation(value: unknown): value is TranslationFormState {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const record = value as Record<string, unknown>;

    return (
        typeof record.language_id === 'number' &&
        typeof record.title === 'string' &&
        typeof record.slug === 'string' &&
        typeof record.content === 'string' &&
        typeof record.hero_heading === 'string' &&
        typeof record.hero_subheading === 'string' &&
        typeof record.hero_cta_text === 'string' &&
        typeof record.hero_cta_link === 'string' &&
        (record.status === 'Draft' || record.status === 'Published') &&
        typeof record.meta_title === 'string' &&
        typeof record.meta_description === 'string'
    );
}

function buildInitialTranslations(
    languages: LanguageOption[],
    page: PageData | null,
): Record<number, TranslationFormState> {
    const values: Record<number, TranslationFormState> = {};

    for (const lang of languages) {
        const existing = page?.translations[lang.code];

        values[lang.id] = {
            language_id: lang.id,
            title: existing?.title ?? '',
            slug: existing?.slug ?? '',
            content: existing?.content ?? '',
            hero_heading: existing?.hero_heading ?? '',
            hero_subheading: existing?.hero_subheading ?? '',
            hero_cta_text: existing?.hero_cta_text ?? '',
            hero_cta_link: existing?.hero_cta_link ?? '',
            status: existing?.status === 'Published' ? 'Published' : 'Draft',
            meta_title: existing?.meta_title ?? '',
            meta_description: existing?.meta_description ?? '',
        };
    }

    return values;
}

const TEMPLATE_DESCRIPTIONS: Record<
    string,
    { title: string; description: string; layoutHint: string }
> = {
    default: {
        title: 'Halaman Standar',
        description:
            'Tata letak bacaan nyaman untuk Profil, Visi-Misi, dan Struktur Organisasi.',
        layoutHint: '[ Judul ] [ Kolom Bacaan Nyaman ]',
    },
    'full-width': {
        title: 'Lebar Penuh',
        description:
            'Memanfaatkan lebar penuh layar, cocok untuk tabel besar atau bagan alur.',
        layoutHint: '[ ======== Area Lebar Penuh ======== ]',
    },
    landing: {
        title: 'Halaman Arahan',
        description:
            'Menonjolkan pesan pembuka dan tombol ajakan layanan utama.',
        layoutHint: '[ Spanduk Utama ] [ Blok Layanan ]',
    },
    contact: {
        title: 'Kontak & Peta Lokasi',
        description:
            'Menyertakan formulir pengiriman pesan masyarakat dan peta instansi.',
        layoutHint: '[ Info & Peta ] [ Formulir Pesan ]',
    },
    testimonials: {
        title: 'Testimoni Pengunjung',
        description:
            'Menampilkan ulasan masyarakat yang telah dimoderasi beserta formulir ulasan.',
        layoutHint: '[ Kartu Ulasan ] [ Kirim Testimoni ]',
    },
};

export default function PageForm({
    page,
    languages,
    canUseCodeMode,
    templateOptions,
}: {
    page: PageData | null;
    languages: LanguageOption[];
    canUseCodeMode: boolean;
    templateOptions: TemplateOption[];
}) {
    const isEditing = page !== null;
    const defaultLanguage = languages[0];
    const [activeLanguageId, setActiveLanguageId] = useState<number>(
        languages[0]?.id ?? 0,
    );

    const form = useForm<PageFormData>({
        lock_version: page?.lock_version ?? 0,
        mode: page?.mode ?? 'Template',
        template_key:
            page?.template_key ?? templateOptions[0]?.key ?? 'default',
        hero_enabled: page?.hero_enabled ?? false,
        hero_image: page?.hero_image ?? '',
        sidebar_enabled: page?.sidebar_enabled ?? false,
        translations: buildInitialTranslations(languages, page),
    });

    // Error dari backend memakai key index-array `translations.{index}.field`
    // sesuai urutan padat `language_id` yang benar-benar disubmit. Potret
    // urutan `errorLanguageIds` dijaga per respons request agar tidak bergeser
    // walau pengguna mengedit judul selama/sesudah validasi.
    const [errorLanguageIds, setErrorLanguageIds] = useState<number[]>(() =>
        languages.map((lang) => lang.id),
    );
    const errorsAt = form.errors as Record<string, string | undefined>;
    const translationsError = errorsAt.translations;

    const { lockError, clearPageLockError } = useLockRejection(
        form.errors.lock_version,
    );

    function updateTranslation(
        languageId: number,
        patch: Partial<TranslationFormState>,
    ) {
        const current = form.data.translations[languageId];

        form.setData('translations', {
            ...form.data.translations,
            [languageId]: { ...current, ...patch },
        });
    }

    function submit(e: FormEvent) {
        e.preventDefault();
        // Submit baru menggantikan hasil penolakan yang dibawa halaman.
        clearPageLockError();

        const submittedIds = languages
            .filter(
                (lang) => form.data.translations[lang.id]?.title.trim() !== '',
            )
            .map((lang) => lang.id);

        form.transform((data) => ({
            ...data,
            translations: submittedIds.map((langId) => {
                const t = data.translations[langId];

                return {
                    language_id: langId,
                    title: t.title,
                    slug: t.slug || null,
                    content: t.content || null,
                    hero_heading: t.hero_heading || null,
                    hero_subheading: t.hero_subheading || null,
                    hero_cta_text: t.hero_cta_text || null,
                    hero_cta_link: t.hero_cta_link || null,
                    status: t.status,
                    meta_title: t.meta_title || null,
                    meta_description: t.meta_description || null,
                };
            }),
        }));

        // Bila validasi gagal pada bahasa yang sedang TIDAK aktif, simpan
        // potret indeks payload request ini lalu loncat ke tab yang tepat.
        const options = {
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
            onSuccess: () => {
                setErrorLanguageIds(languages.map((lang) => lang.id));
                autosave.clear();
            },
        };

        if (isEditing) {
            form.put(pagesRoutes.update.url(page.id), options);
        } else {
            form.post(pagesRoutes.store.url(), options);
        }
    }

    const activeTranslation = form.data.translations[activeLanguageId];

    // Bahasa aktif untuk Kotak Terbitkan — mengikuti tab bahasa.
    const activeLanguage = languages.find(
        (lang) => lang.id === activeLanguageId,
    );
    const activeFieldError = (field: string): string | undefined =>
        translationFieldError(
            errorLanguageIds,
            errorsAt,
            activeLanguageId,
            field,
        );

    const languageTabErrors = buildLanguageTabErrors(
        languages,
        errorLanguageIds,
        errorsAt,
    );
    const templateCardRefs = useRef<Record<string, HTMLButtonElement | null>>(
        {},
    );

    // Autosave lokal: snapshot seluruh form. Kunci memuat id pengguna agar
    // draft terisolasi per akun.
    const userId = usePage().props.auth?.user?.id ?? 0;
    const autosave = useLocalAutosave(
        { form: form.data },
        {
            key: buildAutosaveKey(userId, 'page', page?.id ?? 'new'),
            serverUpdatedAt: page?.updated_at ?? null,
            serverLockVersion: page?.lock_version ?? null,
            enabled: form.isDirty && !form.processing,
        },
    );
    const unsavedGuard = useUnsavedChangesGuard({
        isDirty: form.isDirty,
        isProcessing: form.processing,
        isAutosaveSafe: autosave.snapshotState.status === 'verified-current',
        onBeforeLeave: () => autosave.flush(),
    });

    function restoreAutosave() {
        // Token dasar snapshot dibaca SEBELUM restore menutup tawaran.
        // Data draft dikirim dengan token asalnya — bila server sudah
        // berubah, backend menolak dan pengguna rebase eksplisit.
        const baseToken = autosave.backup?.baseLockVersion ?? null;
        const restored = autosave.restore();

        if (!restored || typeof restored !== 'object') {
            return;
        }

        const snapForm: Partial<PageFormData> =
            typeof restored.form === 'object' && restored.form !== null
                ? restored.form
                : {};

        // Rekonsiliasi dengan bahasa aktif + default terbaru agar bahasa baru
        // (atau skema berubah) tak membuat form crash/kehilangan field.
        const merged = reconcileSnapshotTranslations(
            snapForm.translations,
            languages.map((lang) => lang.id),
            buildInitialTranslations(languages, page),
            isSnapshotTranslation,
        );

        if (merged === null) {
            return;
        }

        form.setData({
            // Pertahankan token asal snapshot; null = tak diketahui
            // (snapshot lama) → submit ditolak sampai rebase eksplisit.
            lock_version: resolveSnapshotLockVersion(baseToken),
            mode:
                snapForm.mode === 'Code' || snapForm.mode === 'Template'
                    ? snapForm.mode
                    : form.data.mode,
            template_key:
                typeof snapForm.template_key === 'string'
                    ? snapForm.template_key
                    : form.data.template_key,
            hero_enabled:
                typeof snapForm.hero_enabled === 'boolean'
                    ? snapForm.hero_enabled
                    : form.data.hero_enabled,
            hero_image:
                typeof snapForm.hero_image === 'string'
                    ? snapForm.hero_image
                    : form.data.hero_image,
            sidebar_enabled:
                typeof snapForm.sidebar_enabled === 'boolean'
                    ? snapForm.sidebar_enabled
                    : form.data.sidebar_enabled,
            translations: merged,
        });
    }

    // Rebase eksplisit: pengguna sadar server berubah dan memilih menimpa
    // dengan isi draft ini memakai token server kini.
    function rebaseToServer() {
        if (page === null) {
            return;
        }

        form.setData('lock_version', page.lock_version);
        form.clearErrors('lock_version');
        clearPageLockError();
        autosave.rebase(page.lock_version);
    }

    // Buang isi restore lalu muat ulang agar form kembali ke data + token
    // server terbaru (discard saja menyisakan token basi di form).
    function discardAndReload() {
        autosave.discard();
        window.location.reload();
    }

    // Penolakan backend (token basi/null) juga membuka jalan keluar walau
    // hook tak menandai konflik — mis. draft tanpa riwayat restore. Hanya
    // penolakan submit sesi ini: error dari props halaman sudah kedaluwarsa
    // sebagai dasar draft (form kini memegang token server).
    const showRestoreConflict =
        !autosave.backup &&
        (autosave.hasConflict ||
            autosave.restoredUnknown ||
            form.errors.lock_version !== undefined);

    return (
        <>
            <Head title={isEditing ? 'Ubah Halaman' : 'Tambah Halaman'} />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold">
                        {isEditing ? 'Ubah halaman' : 'Tambah halaman'}
                    </h1>
                    <EditorSaveStatus
                        isDirty={form.isDirty}
                        isProcessing={form.processing}
                        autosaveState={autosave.snapshotState}
                        hasConflict={
                            showRestoreConflict || lockError !== undefined
                        }
                    />
                </div>
                {lockError && (
                    <p
                        role="alert"
                        data-testid="lock-conflict"
                        className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm dark:border-red-800 dark:bg-red-950"
                    >
                        {lockError}
                    </p>
                )}
                {autosave.backup && (
                    <AutosaveBanner
                        savedAt={autosave.backup.savedAt}
                        conflict={autosave.hasConflict}
                        unknownBase={autosave.baseUnknown}
                        onRestore={restoreAutosave}
                        onDiscard={autosave.discard}
                    />
                )}
                {showRestoreConflict && (
                    <div
                        role="alert"
                        data-testid="autosave-conflict"
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-800 dark:bg-amber-950"
                    >
                        <p>
                            {autosave.restoredUnknown
                                ? 'Perhatian: versi dasar draft ini tidak diketahui, sehingga data server mungkin sudah berubah. Menyimpan akan ditolak sampai Anda memilih salah satu tindakan berikut.'
                                : 'Perhatian: draft ini dibuat dari versi lama dan data di server sudah berubah. Menyimpan akan ditolak sampai Anda memilih salah satu tindakan berikut.'}
                        </p>
                        <div className="flex gap-2">
                            {isEditing && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={rebaseToServer}
                                >
                                    Pertahankan draft saya (timpa versi server)
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={discardAndReload}
                            >
                                Muat versi server (buang draft saya)
                            </Button>
                        </div>
                    </div>
                )}
                {!autosave.backup &&
                    autosave.snapshotState.status === 'verified-current' && (
                        <p className="text-xs text-muted-foreground">
                            Draft otomatis tersimpan.
                        </p>
                    )}
                <UnsavedChangesDialog
                    open={unsavedGuard.pendingUrl !== null}
                    autosaveState={autosave.snapshotState}
                    isProcessing={unsavedGuard.isProcessing}
                    onStay={unsavedGuard.cancelLeave}
                    onLeave={unsavedGuard.confirmLeave}
                />

                <form onSubmit={submit} className="space-y-6">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="space-y-4 lg:col-span-2">
                            <div className="space-y-4">
                                {canUseCodeMode && (
                                    <div className="max-w-xs space-y-1">
                                        <Label htmlFor="page-mode">
                                            Mode Editor (Khusus Admin Sistem)
                                        </Label>
                                        <Select
                                            value={form.data.mode}
                                            onValueChange={(value) =>
                                                form.setData(
                                                    'mode',
                                                    value === 'Code'
                                                        ? 'Code'
                                                        : 'Template',
                                                )
                                            }
                                        >
                                            <SelectTrigger
                                                id="page-mode"
                                                className="w-full"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Template">
                                                    Editor Visual (Template)
                                                </SelectItem>
                                                <SelectItem value="Code">
                                                    Mode Kode HTML (Lanjutan)
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={form.errors.mode}
                                        />
                                    </div>
                                )}

                                {form.data.mode === 'Template' && (
                                    <div className="space-y-2">
                                        <Label>Pilih Tata Letak Halaman</Label>
                                        <div
                                            role="radiogroup"
                                            aria-label="Pilih tata letak halaman"
                                            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                                        >
                                            {templateOptions.map(
                                                (option, optionIndex) => {
                                                    const meta =
                                                        TEMPLATE_DESCRIPTIONS[
                                                            option.key
                                                        ];
                                                    const selected =
                                                        form.data
                                                            .template_key ===
                                                        option.key;
                                                    const hasAnySelected =
                                                        templateOptions.some(
                                                            (item) =>
                                                                item.key ===
                                                                form.data
                                                                    .template_key,
                                                        );
                                                    const isTabStop =
                                                        selected ||
                                                        (!hasAnySelected &&
                                                            optionIndex === 0);

                                                    return (
                                                        <button
                                                            key={option.key}
                                                            ref={(el) => {
                                                                templateCardRefs.current[
                                                                    option.key
                                                                ] = el;
                                                            }}
                                                            type="button"
                                                            role="radio"
                                                            tabIndex={
                                                                isTabStop
                                                                    ? 0
                                                                    : -1
                                                            }
                                                            aria-checked={
                                                                selected
                                                            }
                                                            data-testid={`template-card-${option.key}`}
                                                            onClick={() =>
                                                                form.setData(
                                                                    'template_key',
                                                                    option.key,
                                                                )
                                                            }
                                                            onKeyDown={(
                                                                event,
                                                            ) => {
                                                                const nextIdx =
                                                                    resolveRovingIndex(
                                                                        optionIndex,
                                                                        templateOptions.length,
                                                                        event.key,
                                                                        true,
                                                                    );

                                                                if (
                                                                    nextIdx ===
                                                                    null
                                                                ) {
                                                                    return;
                                                                }

                                                                event.preventDefault();
                                                                const nextOpt =
                                                                    templateOptions[
                                                                        nextIdx
                                                                    ];

                                                                if (!nextOpt) {
                                                                    return;
                                                                }

                                                                form.setData(
                                                                    'template_key',
                                                                    nextOpt.key,
                                                                );
                                                                templateCardRefs.current[
                                                                    nextOpt.key
                                                                ]?.focus();
                                                            }}
                                                            className={`flex flex-col justify-between rounded-lg border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                                                                selected
                                                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                                    : 'hover:border-foreground/30'
                                                            }`}
                                                        >
                                                            <div className="space-y-1.5">
                                                                <div className="rounded bg-muted px-2 py-1.5 text-center font-mono text-[10px] text-muted-foreground">
                                                                    {meta?.layoutHint ??
                                                                        `[ ${option.label} ]`}
                                                                </div>
                                                                <p className="text-sm font-semibold">
                                                                    {meta?.title ??
                                                                        option.label}
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {meta?.description ??
                                                                        `Tata letak ${option.label}`}
                                                                </p>
                                                            </div>
                                                        </button>
                                                    );
                                                },
                                            )}
                                        </div>
                                        <InputError
                                            message={form.errors.template_key}
                                        />
                                    </div>
                                )}
                            </div>

                            <InputError message={translationsError} />

                            <LanguageTabs
                                languages={languages}
                                idPrefix="page"
                                active={activeLanguageId}
                                onActiveChange={setActiveLanguageId}
                                errors={languageTabErrors}
                                renderPanel={(lang) => {
                                    const t = form.data.translations[lang.id];
                                    const fieldError = (
                                        field: string,
                                    ): string | undefined =>
                                        translationFieldError(
                                            errorLanguageIds,
                                            errorsAt,
                                            lang.id,
                                            field,
                                        );

                                    return (
                                        <div className="space-y-3">
                                            <div className="space-y-1">
                                                <Label
                                                    htmlFor={`page-title-${lang.id}`}
                                                >
                                                    Judul ({lang.code})
                                                </Label>
                                                <Input
                                                    id={`page-title-${lang.id}`}
                                                    value={t.title}
                                                    onChange={(e) => {
                                                        const title =
                                                            e.target.value;
                                                        const autoSlug =
                                                            t.slug === '' ||
                                                            t.slug ===
                                                                slugify(
                                                                    t.title,
                                                                );

                                                        updateTranslation(
                                                            lang.id,
                                                            {
                                                                title,
                                                                slug: autoSlug
                                                                    ? slugify(
                                                                          title,
                                                                      )
                                                                    : t.slug,
                                                            },
                                                        );
                                                    }}
                                                    placeholder={`Judul dalam ${lang.name}`}
                                                />
                                                <InputError
                                                    message={fieldError(
                                                        'title',
                                                    )}
                                                />
                                            </div>

                                            {form.data.mode === 'Code' &&
                                            !canUseCodeMode ? (
                                                <p
                                                    role="alert"
                                                    className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                                                >
                                                    Halaman ini memakai mode
                                                    Code dan hanya dapat diubah
                                                    pengguna dengan izin mode
                                                    Code.
                                                </p>
                                            ) : form.data.mode === 'Code' ? (
                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`page-content-${lang.id}`}
                                                    >
                                                        Konten HTML ({lang.code}
                                                        )
                                                    </Label>
                                                    <textarea
                                                        id={`page-content-${lang.id}`}
                                                        value={t.content}
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    content:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                        rows={14}
                                                        className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
                                                        placeholder={`Markup HTML dalam ${lang.name}`}
                                                    />
                                                    <InputError
                                                        message={fieldError(
                                                            'content',
                                                        )}
                                                    />
                                                    {canUseCodeMode && (
                                                        <AiSuggestButton
                                                            label="Sesuaikan markup (AI)"
                                                            endpoint={aiRoutes.markupConform.url()}
                                                            payload={() => ({
                                                                source_html:
                                                                    t.content,
                                                            })}
                                                            onAccept={(html) =>
                                                                updateTranslation(
                                                                    lang.id,
                                                                    {
                                                                        content:
                                                                            html,
                                                                    },
                                                                )
                                                            }
                                                            disabled={
                                                                t.content.trim() ===
                                                                ''
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="space-y-2">
                                                    <Label
                                                        htmlFor={`page-content-${lang.id}`}
                                                    >
                                                        Konten ({lang.code})
                                                    </Label>
                                                    <RichTextEditor
                                                        id={`page-content-${lang.id}`}
                                                        value={t.content}
                                                        onChange={(content) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                { content },
                                                            )
                                                        }
                                                        ariaLabel={`Konten halaman dalam ${lang.name}`}
                                                        uploadContext={{
                                                            modelType: 'Page',
                                                            modelId:
                                                                page?.id ??
                                                                null,
                                                        }}
                                                    />
                                                    <InputError
                                                        message={fieldError(
                                                            'content',
                                                        )}
                                                    />
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {defaultLanguage && (
                                                            <AiSuggestButton
                                                                label="Terjemahkan dengan AI"
                                                                endpoint={aiRoutes.translate.url()}
                                                                payload={() => ({
                                                                    source_text:
                                                                        form
                                                                            .data
                                                                            .translations[
                                                                            defaultLanguage
                                                                                .id
                                                                        ]
                                                                            ?.content ??
                                                                        '',
                                                                    source_locale:
                                                                        defaultLanguage.code,
                                                                    target_locale:
                                                                        lang.code,
                                                                })}
                                                                onAccept={(
                                                                    content,
                                                                ) =>
                                                                    updateTranslation(
                                                                        lang.id,
                                                                        {
                                                                            content,
                                                                        },
                                                                    )
                                                                }
                                                                disabled={
                                                                    !form.data
                                                                        .translations[
                                                                        defaultLanguage
                                                                            .id
                                                                    ]?.content
                                                                }
                                                            />
                                                        )}
                                                        <AiSuggestButton
                                                            label="Koreksi dengan AI"
                                                            endpoint={aiRoutes.refine.url()}
                                                            payload={() => ({
                                                                source_text:
                                                                    t.content,
                                                            })}
                                                            onAccept={(
                                                                content,
                                                            ) =>
                                                                updateTranslation(
                                                                    lang.id,
                                                                    { content },
                                                                )
                                                            }
                                                            disabled={
                                                                t.content.trim() ===
                                                                ''
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                }}
                            />
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2 rounded-md border p-3">
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="page-hero-enabled"
                                        checked={form.data.hero_enabled}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                'hero_enabled',
                                                checked === true,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="page-hero-enabled"
                                        className="font-normal"
                                    >
                                        Aktifkan hero
                                    </Label>
                                </div>

                                {form.data.hero_enabled && (
                                    <>
                                        <div className="space-y-1">
                                            {form.data.hero_image && (
                                                <img
                                                    src={form.data.hero_image}
                                                    alt="Pratinjau hero"
                                                    className="aspect-video w-full rounded-md border object-cover"
                                                />
                                            )}
                                            <div className="flex gap-2">
                                                <MediaPicker
                                                    onPick={(_mediaId, url) =>
                                                        form.setData(
                                                            'hero_image',
                                                            url,
                                                        )
                                                    }
                                                />
                                                {form.data.hero_image && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            form.setData(
                                                                'hero_image',
                                                                '',
                                                            )
                                                        }
                                                    >
                                                        Hapus
                                                    </Button>
                                                )}
                                            </div>
                                            <InputError
                                                message={form.errors.hero_image}
                                            />
                                        </div>

                                        {activeTranslation && (
                                            <div className="space-y-2">
                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`page-hero-heading-${activeLanguageId}`}
                                                    >
                                                        Judul hero (
                                                        {
                                                            languages.find(
                                                                (l) =>
                                                                    l.id ===
                                                                    activeLanguageId,
                                                            )?.code
                                                        }
                                                        )
                                                    </Label>
                                                    <Input
                                                        id={`page-hero-heading-${activeLanguageId}`}
                                                        value={
                                                            activeTranslation.hero_heading
                                                        }
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                activeLanguageId,
                                                                {
                                                                    hero_heading:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`page-hero-subheading-${activeLanguageId}`}
                                                    >
                                                        Subjudul hero
                                                    </Label>
                                                    <Input
                                                        id={`page-hero-subheading-${activeLanguageId}`}
                                                        value={
                                                            activeTranslation.hero_subheading
                                                        }
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                activeLanguageId,
                                                                {
                                                                    hero_subheading:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div className="space-y-1">
                                                        <Label
                                                            htmlFor={`page-hero-cta-text-${activeLanguageId}`}
                                                        >
                                                            Teks CTA
                                                        </Label>
                                                        <Input
                                                            id={`page-hero-cta-text-${activeLanguageId}`}
                                                            value={
                                                                activeTranslation.hero_cta_text
                                                            }
                                                            onChange={(e) =>
                                                                updateTranslation(
                                                                    activeLanguageId,
                                                                    {
                                                                        hero_cta_text:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label
                                                            htmlFor={`page-hero-cta-link-${activeLanguageId}`}
                                                        >
                                                            Tautan CTA
                                                        </Label>
                                                        <Input
                                                            id={`page-hero-cta-link-${activeLanguageId}`}
                                                            value={
                                                                activeTranslation.hero_cta_link
                                                            }
                                                            onChange={(e) =>
                                                                updateTranslation(
                                                                    activeLanguageId,
                                                                    {
                                                                        hero_cta_link:
                                                                            e
                                                                                .target
                                                                                .value,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="flex items-center gap-2 rounded-md border p-3">
                                <Checkbox
                                    id="page-sidebar-enabled"
                                    checked={form.data.sidebar_enabled}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'sidebar_enabled',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="page-sidebar-enabled"
                                    className="font-normal"
                                >
                                    Aktifkan sidebar
                                </Label>
                            </div>

                            <div className="space-y-1 rounded-md border p-3">
                                <div className="flex items-center gap-2">
                                    <Checkbox id="page-add-to-menu" disabled />
                                    <Label
                                        htmlFor="page-add-to-menu"
                                        className="font-normal text-muted-foreground"
                                    >
                                        Tambahkan ke menu
                                    </Label>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Akan aktif setelah integrasi Menu tersedia.
                                </p>
                            </div>

                            {activeTranslation &&
                                (activeLanguage === undefined ? (
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                    >
                                        {form.processing
                                            ? 'Menyimpan…'
                                            : 'Simpan'}
                                    </Button>
                                ) : (
                                    <PublishBox
                                        idPrefix="page"
                                        languageId={activeLanguage.id}
                                        languageCode={activeLanguage.code}
                                        languageName={activeLanguage.name}
                                        status={activeTranslation.status}
                                        translationsSummary={languages.map(
                                            (lang) => ({
                                                languageCode: lang.code,
                                                languageName: lang.name,
                                                status:
                                                    form.data.translations[
                                                        lang.id
                                                    ]?.status ?? 'Draft',
                                                hasTitle:
                                                    (
                                                        form.data.translations[
                                                            lang.id
                                                        ]?.title ?? ''
                                                    ).trim() !== '',
                                            }),
                                        )}
                                        onStatusChange={(status) =>
                                            updateTranslation(
                                                activeLanguageId,
                                                {
                                                    status,
                                                },
                                            )
                                        }
                                        statusError={activeFieldError('status')}
                                        processing={form.processing}
                                        cancelHref={pagesRoutes.index.url()}
                                        preview={
                                            <>
                                                <PagePreviewDialog
                                                    endpoint={pagesRoutes.preview.url()}
                                                    payload={() => ({
                                                        mode: form.data.mode,
                                                        template_key:
                                                            form.data
                                                                .template_key,
                                                        title: activeTranslation.title,
                                                        content:
                                                            activeTranslation.content,
                                                    })}
                                                />
                                                {page !== null &&
                                                    activeLanguage !==
                                                        undefined && (
                                                        <RevisionHistoryDialog
                                                            endpoint={pagesRoutes.revisions.url(
                                                                page.id,
                                                                {
                                                                    query: {
                                                                        language_id:
                                                                            activeLanguage.id,
                                                                    },
                                                                },
                                                            )}
                                                            languageName={
                                                                activeLanguage.name
                                                            }
                                                            onRestore={(
                                                                revision,
                                                            ) =>
                                                                updateTranslation(
                                                                    activeLanguage.id,
                                                                    {
                                                                        title: revision.title,
                                                                        content:
                                                                            revision.body,
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    )}
                                            </>
                                        }
                                    />
                                ))}

                            {activeTranslation && (
                                <AdvancedPanel
                                    languageCode={activeLanguage?.code ?? ''}
                                    hasError={
                                        activeFieldError('slug') !==
                                            undefined ||
                                        activeFieldError('meta_title') !==
                                            undefined ||
                                        activeFieldError('meta_description') !==
                                            undefined
                                    }
                                >
                                    <div className="space-y-1">
                                        <Label
                                            htmlFor={`page-slug-${activeLanguageId}`}
                                        >
                                            Slug
                                        </Label>
                                        <Input
                                            id={`page-slug-${activeLanguageId}`}
                                            value={activeTranslation.slug}
                                            onChange={(e) =>
                                                updateTranslation(
                                                    activeLanguageId,
                                                    {
                                                        slug: e.target.value,
                                                    },
                                                )
                                            }
                                            placeholder="otomatis-dari-judul"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label
                                            htmlFor={`page-meta-title-${activeLanguageId}`}
                                        >
                                            Meta title
                                        </Label>
                                        <Input
                                            id={`page-meta-title-${activeLanguageId}`}
                                            value={activeTranslation.meta_title}
                                            onChange={(e) =>
                                                updateTranslation(
                                                    activeLanguageId,
                                                    {
                                                        meta_title:
                                                            e.target.value,
                                                    },
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label
                                            htmlFor={`page-meta-description-${activeLanguageId}`}
                                        >
                                            Meta description
                                        </Label>
                                        <textarea
                                            id={`page-meta-description-${activeLanguageId}`}
                                            value={
                                                activeTranslation.meta_description
                                            }
                                            onChange={(e) =>
                                                updateTranslation(
                                                    activeLanguageId,
                                                    {
                                                        meta_description:
                                                            e.target.value,
                                                    },
                                                )
                                            }
                                            rows={2}
                                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        />
                                    </div>
                                </AdvancedPanel>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}

PageForm.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Halaman',
            href: pagesIndex(),
        },
    ],
};
