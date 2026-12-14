import { Head, useForm, useHttp, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { AdvancedPanel } from '@/components/admin/advanced-panel';
import { AiSuggestButton } from '@/components/admin/ai-suggest-button';
import { AutosaveBanner } from '@/components/admin/autosave-banner';
import { EditorSaveStatus } from '@/components/admin/editor-save-status';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { PostPreviewDialog } from '@/components/admin/post-preview-dialog';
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
import {
    buildLanguageTabErrors,
    erroredLanguageId,
    translationFieldError,
} from '@/lib/translation-errors';
import { dashboard } from '@/routes/admin';
import aiRoutes from '@/routes/admin/ai';
import postsRoutes, { index as postsIndex } from '@/routes/admin/posts';
import { quickStore } from '@/routes/admin/tags';

type ContentTypeOption = {
    id: number;
    slug: string;
    name: string;
    writing_style_id: number | null;
};

type CategoryOption = {
    id: number;
    name: string;
};

type TagOption = {
    id: number;
    name: string;
};

type FeaturedMedia = {
    id: number;
    url: string;
    thumb_url: string;
    alt: string;
};

type PostTranslationData = {
    language_id: number;
    title: string;
    slug: string;
    body: string | null;
    status: string;
    published_at: string | null;
    meta_title: string | null;
    meta_description: string | null;
};

type PostData = {
    id: number;
    updated_at: string | null;
    lock_version: number;
    type_id: number;
    category_id: number | null;
    featured_media: FeaturedMedia | null;
    tag_ids: number[];
    /** Keyed by kode bahasa (mis. 'id', 'en') — bukan language_id. */
    translations: Record<string, PostTranslationData>;
};

type TranslationFormState = {
    language_id: number;
    title: string;
    slug: string;
    body: string;
    status: 'Draft' | 'Published';
    published_at: string;
    meta_title: string;
    meta_description: string;
};

type PostFormData = {
    /**
     * Token optimistic locking. Null berarti tak diketahui (restore dari
     * snapshot lama) — backend menolak sampai rebase/buang eksplisit.
     */
    lock_version: number | null;
    type_id: number | null;
    category_id: number | null;
    tags: number[];
    featured_media_id: number | null;
    translations: Record<number, TranslationFormState>;
};

type QuickTagForm = {
    language_id: number;
    name: string;
};

type QuickTagResponse = TagOption & {
    created: boolean;
};

/** Slugify ringan tanpa dependensi tambahan — dipakai untuk auto-slug dari judul. */
function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
}

/** Konversi datetime tersimpan ("YYYY-MM-DD HH:mm:ss") ke format <input type="datetime-local">. */
function toDatetimeLocal(value: string | null): string {
    if (!value) {
        return '';
    }

    return value.replace(' ', 'T').slice(0, 16);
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
        typeof record.body === 'string' &&
        (record.status === 'Draft' || record.status === 'Published') &&
        typeof record.published_at === 'string' &&
        typeof record.meta_title === 'string' &&
        typeof record.meta_description === 'string'
    );
}

function buildInitialTranslations(
    languages: LanguageOption[],
    post: PostData | null,
): Record<number, TranslationFormState> {
    const values: Record<number, TranslationFormState> = {};

    for (const lang of languages) {
        const existing = post?.translations[lang.code];

        values[lang.id] = {
            language_id: lang.id,
            title: existing?.title ?? '',
            slug: existing?.slug ?? '',
            body: existing?.body ?? '',
            status: existing?.status === 'Published' ? 'Published' : 'Draft',
            published_at: toDatetimeLocal(existing?.published_at ?? null),
            meta_title: existing?.meta_title ?? '',
            meta_description: existing?.meta_description ?? '',
        };
    }

    return values;
}

export default function PostForm({
    post,
    initialTypeSlug = null,
    languages,
    contentTypes,
    categories,
    tags,
}: {
    post: PostData | null;
    initialTypeSlug?: string | null;
    languages: LanguageOption[];
    contentTypes: ContentTypeOption[];
    categories: CategoryOption[];
    tags: TagOption[];
}) {
    const isEditing = post !== null;
    const preselectedType =
        initialTypeSlug !== null
            ? contentTypes.find((ct) => ct.slug === initialTypeSlug)
            : undefined;

    /** Backend selalu mengurutkan bahasa default sebagai opsi pertama. */
    const defaultLanguage = languages[0];
    const [activeLanguageId, setActiveLanguageId] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const [availableTags, setAvailableTags] = useState(tags);
    const [featuredPreview, setFeaturedPreview] =
        useState<FeaturedMedia | null>(post?.featured_media ?? null);

    const form = useForm<PostFormData>({
        lock_version: post?.lock_version ?? 0,
        type_id:
            post?.type_id ?? preselectedType?.id ?? contentTypes[0]?.id ?? null,
        category_id: post?.category_id ?? null,
        tags: post?.tag_ids ?? [],
        featured_media_id: post?.featured_media?.id ?? null,
        translations: buildInitialTranslations(languages, post),
    });
    const quickTag = useHttp<QuickTagForm, QuickTagResponse>({
        language_id: defaultLanguage?.id ?? 0,
        name: '',
    });

    // Error dari backend memakai key index-array `translations.{index}.field`
    // sesuai urutan padat `language_id` yang benar-benar disubmit (bahasa
    // opsional yang judulnya kosong difilter sebelum kirim). Potret urutan
    // `errorLanguageIds` dijaga per respons request agar tidak bergeser walau
    // pengguna mengedit judul selama/sesudah validasi.
    const [errorLanguageIds, setErrorLanguageIds] = useState<number[]>(() =>
        languages.map((lang) => lang.id),
    );
    const errorsAt = form.errors as Record<string, string | undefined>;
    const translationsError = errorsAt.translations;

    const { lockError, clearPageLockError } = useLockRejection(
        form.errors.lock_version,
    );

    // Gaya bahasa dari jenis konten yang dipilih — dipakai sebagai konteks "Koreksi dengan AI".
    const selectedWritingStyleId =
        contentTypes.find((ct) => ct.id === form.data.type_id)
            ?.writing_style_id ?? null;

    // Bahasa aktif untuk Kotak Terbitkan di kolom kanan — mengikuti tab bahasa.
    const activeLanguage = languages.find(
        (lang) => lang.id === activeLanguageId,
    );
    const activeTranslation = form.data.translations[activeLanguageId];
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

    // Autosave lokal: snapshot form + pratinjau gambar unggulan. Kunci
    // memuat id pengguna agar draft terisolasi per akun.
    const userId = usePage().props.auth?.user?.id ?? 0;
    const autosave = useLocalAutosave(
        { form: form.data, featuredPreview },
        {
            key: buildAutosaveKey(userId, 'post', post?.id ?? 'new'),
            serverUpdatedAt: post?.updated_at ?? null,
            serverLockVersion: post?.lock_version ?? null,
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

        const snapForm: Partial<PostFormData> =
            typeof restored.form === 'object' && restored.form !== null
                ? restored.form
                : {};

        // Rekonsiliasi dengan bahasa aktif + default terbaru agar bahasa baru
        // (atau skema berubah) tak membuat form crash/kehilangan field.
        const merged = reconcileSnapshotTranslations(
            snapForm.translations,
            languages.map((lang) => lang.id),
            buildInitialTranslations(languages, post),
            isSnapshotTranslation,
        );

        if (merged === null) {
            return;
        }

        form.setData({
            // Pertahankan token asal snapshot; null = tak diketahui
            // (snapshot lama) → submit ditolak sampai rebase eksplisit.
            lock_version: resolveSnapshotLockVersion(baseToken),
            type_id:
                typeof snapForm.type_id === 'number' ||
                snapForm.type_id === null
                    ? snapForm.type_id
                    : form.data.type_id,
            category_id:
                typeof snapForm.category_id === 'number' ||
                snapForm.category_id === null
                    ? snapForm.category_id
                    : form.data.category_id,
            tags:
                Array.isArray(snapForm.tags) &&
                snapForm.tags.every((id) => typeof id === 'number')
                    ? snapForm.tags
                    : form.data.tags,
            featured_media_id:
                typeof snapForm.featured_media_id === 'number' ||
                snapForm.featured_media_id === null
                    ? snapForm.featured_media_id
                    : form.data.featured_media_id,
            translations: merged,
        });

        const snapPreview = restored.featuredPreview;

        if (
            snapPreview === null ||
            (typeof snapPreview === 'object' &&
                snapPreview !== null &&
                typeof (snapPreview as FeaturedMedia).id === 'number')
        ) {
            setFeaturedPreview(snapPreview as FeaturedMedia | null);
        }
    }

    // Rebase eksplisit: pengguna sadar server berubah dan memilih menimpa
    // dengan isi draft ini memakai token server kini.
    function rebaseToServer() {
        if (post === null) {
            return;
        }

        form.setData('lock_version', post.lock_version);
        form.clearErrors('lock_version');
        clearPageLockError();
        autosave.rebase(post.lock_version);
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

    function toggleTag(tagId: number, checked: boolean) {
        form.setData(
            'tags',
            checked
                ? [...form.data.tags, tagId]
                : form.data.tags.filter((id) => id !== tagId),
        );
    }

    function createTag() {
        if (quickTag.data.name.trim() === '') {
            return;
        }

        quickTag
            .post(quickStore.url(), {
                onSuccess: (tag) => {
                    setAvailableTags((current) =>
                        current.some((item) => item.id === tag.id)
                            ? current
                            : [...current, { id: tag.id, name: tag.name }],
                    );
                    form.setData(
                        'tags',
                        Array.from(new Set([...form.data.tags, tag.id])),
                    );
                    quickTag.reset('name');
                },
            })
            .catch(() => undefined);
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
                    body: t.body || null,
                    status: t.status,
                    published_at: t.published_at || null,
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
            form.put(postsRoutes.update.url(post.id), options);
        } else {
            form.post(postsRoutes.store.url(), options);
        }
    }

    const activeTypeName =
        contentTypes.find((ct) => ct.id === form.data.type_id)?.name ??
        'Konten';
    const headingLabel = isEditing
        ? `Ubah ${activeTypeName}`
        : `Tambah ${activeTypeName}`;

    return (
        <>
            <Head title={headingLabel} />
            <div className="space-y-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold">{headingLabel}</h1>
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
                        <div className="space-y-2 lg:col-span-2">
                            <InputError message={translationsError} />

                            <LanguageTabs
                                languages={languages}
                                idPrefix="post"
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
                                                    htmlFor={`post-title-${lang.id}`}
                                                >
                                                    Judul ({lang.code})
                                                </Label>
                                                <Input
                                                    id={`post-title-${lang.id}`}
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
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {defaultLanguage && (
                                                        <AiSuggestButton
                                                            label="Terjemahkan dengan AI"
                                                            endpoint={aiRoutes.translate.url()}
                                                            payload={() => ({
                                                                source_text:
                                                                    form.data
                                                                        .translations[
                                                                        defaultLanguage
                                                                            .id
                                                                    ]?.title ??
                                                                    '',
                                                                source_locale:
                                                                    defaultLanguage.code,
                                                                target_locale:
                                                                    lang.code,
                                                            })}
                                                            onAccept={(text) =>
                                                                updateTranslation(
                                                                    lang.id,
                                                                    {
                                                                        title: text,
                                                                    },
                                                                )
                                                            }
                                                            disabled={
                                                                !form.data
                                                                    .translations[
                                                                    defaultLanguage
                                                                        .id
                                                                ]?.title
                                                            }
                                                        />
                                                    )}
                                                    <AiSuggestButton
                                                        label="Koreksi dengan AI"
                                                        endpoint={aiRoutes.refine.url()}
                                                        payload={() => ({
                                                            source_text:
                                                                form.data
                                                                    .translations[
                                                                    lang.id
                                                                ]?.title ?? '',
                                                            writing_style_id:
                                                                selectedWritingStyleId,
                                                        })}
                                                        onAccept={(text) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    title: text,
                                                                },
                                                            )
                                                        }
                                                        disabled={!t.title}
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <Label
                                                    htmlFor={`post-body-${lang.id}`}
                                                >
                                                    Konten ({lang.code})
                                                </Label>
                                                <RichTextEditor
                                                    id={`post-body-${lang.id}`}
                                                    value={t.body}
                                                    onChange={(body) =>
                                                        updateTranslation(
                                                            lang.id,
                                                            {
                                                                body,
                                                            },
                                                        )
                                                    }
                                                    ariaLabel={`Konten dalam ${lang.name}`}
                                                    uploadContext={{
                                                        modelType: 'Post',
                                                        modelId:
                                                            post?.id ?? null,
                                                    }}
                                                />
                                                <InputError
                                                    message={fieldError('body')}
                                                />
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {defaultLanguage && (
                                                        <AiSuggestButton
                                                            label="Terjemahkan dengan AI"
                                                            endpoint={aiRoutes.translate.url()}
                                                            payload={() => ({
                                                                source_text:
                                                                    form.data
                                                                        .translations[
                                                                        defaultLanguage
                                                                            .id
                                                                    ]?.body ??
                                                                    '',
                                                                source_locale:
                                                                    defaultLanguage.code,
                                                                target_locale:
                                                                    lang.code,
                                                            })}
                                                            onAccept={(text) =>
                                                                updateTranslation(
                                                                    lang.id,
                                                                    {
                                                                        body: text,
                                                                    },
                                                                )
                                                            }
                                                            disabled={
                                                                !form.data
                                                                    .translations[
                                                                    defaultLanguage
                                                                        .id
                                                                ]?.body
                                                            }
                                                        />
                                                    )}
                                                    <AiSuggestButton
                                                        label="Koreksi dengan AI"
                                                        endpoint={aiRoutes.refine.url()}
                                                        payload={() => ({
                                                            source_text:
                                                                form.data
                                                                    .translations[
                                                                    lang.id
                                                                ]?.body ?? '',
                                                            writing_style_id:
                                                                selectedWritingStyleId,
                                                        })}
                                                        onAccept={(text) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    body: text,
                                                                },
                                                            )
                                                        }
                                                        disabled={!t.body}
                                                    />
                                                </div>
                                            </div>

                                            <AdvancedPanel
                                                languageCode={lang.code}
                                                hasError={
                                                    fieldError('slug') !==
                                                        undefined ||
                                                    fieldError('meta_title') !==
                                                        undefined ||
                                                    fieldError(
                                                        'meta_description',
                                                    ) !== undefined
                                                }
                                            >
                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`post-slug-${lang.id}`}
                                                    >
                                                        Slug ({lang.code})
                                                    </Label>
                                                    <Input
                                                        id={`post-slug-${lang.id}`}
                                                        value={t.slug}
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    slug: e
                                                                        .target
                                                                        .value,
                                                                },
                                                            )
                                                        }
                                                        placeholder="otomatis-dari-judul"
                                                    />
                                                    <InputError
                                                        message={fieldError(
                                                            'slug',
                                                        )}
                                                    />
                                                </div>

                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`post-meta-title-${lang.id}`}
                                                    >
                                                        Meta title ({lang.code})
                                                    </Label>
                                                    <Input
                                                        id={`post-meta-title-${lang.id}`}
                                                        value={t.meta_title}
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    meta_title:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                    />
                                                    <InputError
                                                        message={fieldError(
                                                            'meta_title',
                                                        )}
                                                    />
                                                </div>

                                                <div className="space-y-1">
                                                    <Label
                                                        htmlFor={`post-meta-description-${lang.id}`}
                                                    >
                                                        Meta description (
                                                        {lang.code})
                                                    </Label>
                                                    <textarea
                                                        id={`post-meta-description-${lang.id}`}
                                                        value={
                                                            t.meta_description
                                                        }
                                                        onChange={(e) =>
                                                            updateTranslation(
                                                                lang.id,
                                                                {
                                                                    meta_description:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                        rows={2}
                                                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                    />
                                                    <InputError
                                                        message={fieldError(
                                                            'meta_description',
                                                        )}
                                                    />
                                                </div>
                                            </AdvancedPanel>
                                        </div>
                                    );
                                }}
                            />
                        </div>

                        <div className="space-y-4">
                            {activeLanguage === undefined ||
                            activeTranslation === undefined ? (
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing ? 'Menyimpan…' : 'Simpan'}
                                </Button>
                            ) : (
                                <PublishBox
                                    idPrefix="post"
                                    languageId={activeLanguage.id}
                                    languageCode={activeLanguage.code}
                                    languageName={activeLanguage.name}
                                    status={activeTranslation.status}
                                    translationsSummary={languages.map(
                                        (lang) => ({
                                            languageCode: lang.code,
                                            languageName: lang.name,
                                            status:
                                                form.data.translations[lang.id]
                                                    ?.status ?? 'Draft',
                                            hasTitle:
                                                (
                                                    form.data.translations[
                                                        lang.id
                                                    ]?.title ?? ''
                                                ).trim() !== '',
                                        }),
                                    )}
                                    publishedAt={activeTranslation.published_at}
                                    onStatusChange={(status) =>
                                        updateTranslation(activeLanguage.id, {
                                            status,
                                        })
                                    }
                                    onPublishedAtChange={(published_at) =>
                                        updateTranslation(activeLanguage.id, {
                                            published_at,
                                        })
                                    }
                                    statusError={activeFieldError('status')}
                                    publishedAtError={activeFieldError(
                                        'published_at',
                                    )}
                                    processing={form.processing}
                                    cancelHref={postsRoutes.index.url()}
                                    preview={
                                        <>
                                            <PostPreviewDialog
                                                endpoint={postsRoutes.preview.url()}
                                                payload={() => ({
                                                    title: activeTranslation.title,
                                                    body: activeTranslation.body,
                                                })}
                                            />
                                            {post !== null &&
                                                activeLanguage !==
                                                    undefined && (
                                                    <RevisionHistoryDialog
                                                        endpoint={postsRoutes.revisions.url(
                                                            post.id,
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
                                                        onRestore={(revision) =>
                                                            updateTranslation(
                                                                activeLanguage.id,
                                                                {
                                                                    title: revision.title,
                                                                    body: revision.body,
                                                                },
                                                            )
                                                        }
                                                    />
                                                )}
                                        </>
                                    }
                                />
                            )}
                            <div className="space-y-1">
                                <Label htmlFor="post-type">Jenis konten</Label>
                                <Select
                                    value={
                                        form.data.type_id !== null
                                            ? String(form.data.type_id)
                                            : undefined
                                    }
                                    onValueChange={(value) =>
                                        form.setData('type_id', Number(value))
                                    }
                                >
                                    <SelectTrigger
                                        id="post-type"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih jenis konten" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {contentTypes.map((ct) => (
                                            <SelectItem
                                                key={ct.id}
                                                value={String(ct.id)}
                                            >
                                                {ct.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.type_id} />
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="post-category">Kategori</Label>
                                <Select
                                    value={
                                        form.data.category_id !== null
                                            ? String(form.data.category_id)
                                            : 'none'
                                    }
                                    onValueChange={(value) =>
                                        form.setData(
                                            'category_id',
                                            value === 'none'
                                                ? null
                                                : Number(value),
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="post-category"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Tanpa kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Tanpa kategori
                                        </SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem
                                                key={category.id}
                                                value={String(category.id)}
                                            >
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.category_id} />
                            </div>

                            <div className="space-y-1">
                                <Label>Tag</Label>
                                <div className="space-y-1 rounded-md border p-3">
                                    {availableTags.length === 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            Belum ada tag.
                                        </p>
                                    )}
                                    {availableTags.map((tag) => (
                                        <div
                                            key={tag.id}
                                            className="flex items-center gap-2"
                                        >
                                            <Checkbox
                                                id={`post-tag-${tag.id}`}
                                                checked={form.data.tags.includes(
                                                    tag.id,
                                                )}
                                                onCheckedChange={(checked) =>
                                                    toggleTag(
                                                        tag.id,
                                                        checked === true,
                                                    )
                                                }
                                            />
                                            <Label
                                                htmlFor={`post-tag-${tag.id}`}
                                                className="font-normal"
                                            >
                                                {tag.name}
                                            </Label>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <Input
                                        value={quickTag.data.name}
                                        onChange={(event) =>
                                            quickTag.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') {
                                                event.preventDefault();
                                                createTag();
                                            }
                                        }}
                                        placeholder="Ketik nama tag baru"
                                        aria-label="Nama tag baru"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={createTag}
                                        disabled={
                                            quickTag.processing ||
                                            quickTag.data.name.trim() === ''
                                        }
                                    >
                                        {quickTag.processing
                                            ? 'Menambah…'
                                            : 'Tambah tag'}
                                    </Button>
                                </div>
                                <InputError
                                    message={
                                        typeof quickTag.errors.name === 'string'
                                            ? quickTag.errors.name
                                            : undefined
                                    }
                                />
                                <InputError message={form.errors.tags} />
                            </div>

                            <div className="space-y-1">
                                <Label>Gambar unggulan</Label>
                                <div className="space-y-2">
                                    {featuredPreview && (
                                        <img
                                            src={
                                                featuredPreview.thumb_url ||
                                                featuredPreview.url
                                            }
                                            alt={
                                                featuredPreview.alt ||
                                                'Pratinjau gambar unggulan'
                                            }
                                            className="aspect-video w-full rounded-md border object-cover"
                                        />
                                    )}
                                    <div className="flex gap-2">
                                        <MediaPicker
                                            onPick={(mediaId, url) => {
                                                form.setData(
                                                    'featured_media_id',
                                                    mediaId,
                                                );
                                                setFeaturedPreview({
                                                    id: mediaId,
                                                    url,
                                                    thumb_url: url,
                                                    alt: '',
                                                });
                                            }}
                                        />
                                        {featuredPreview && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    form.setData(
                                                        'featured_media_id',
                                                        null,
                                                    );
                                                    setFeaturedPreview(null);
                                                }}
                                            >
                                                Hapus
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                <InputError
                                    message={form.errors.featured_media_id}
                                />
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}

PostForm.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Posts',
            href: postsIndex(),
        },
    ],
};
