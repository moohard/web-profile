import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes/admin';
import bannersRoutes, { index as bannersIndex } from '@/routes/admin/banners';

type BannerTranslation = {
    language_id: number;
    title: string;
    subtitle?: string | null;
    eyebrow?: string | null;
    cta_text?: string | null;
    secondary_cta_text?: string | null;
};

type Banner = {
    id: number;
    image_path: string | null;
    video_path: string | null;
    media_type: 'image' | 'video';
    cta_link: string | null;
    secondary_cta_link: string | null;
    is_active: boolean;
    sort_order: number;
    translations: BannerTranslation[];
};

type FormTranslationFields = {
    title: string;
    subtitle: string;
    eyebrow: string;
    cta_text: string;
    secondary_cta_text: string;
};

type BannerForm = {
    image_path: string;
    video_path: string;
    media_type: 'image' | 'video';
    cta_link: string;
    secondary_cta_link: string;
    is_active: boolean;
    sort_order: number;
    translations: Record<number, FormTranslationFields>;
};

function buildInitialTranslations(
    languages: LanguageOption[],
    banner?: Banner,
): Record<number, FormTranslationFields> {
    return Object.fromEntries(
        languages.map((language) => {
            const match = banner?.translations.find(
                (t) => t.language_id === language.id,
            );

            return [
                language.id,
                {
                    title: match?.title ?? '',
                    subtitle: match?.subtitle ?? '',
                    eyebrow: match?.eyebrow ?? '',
                    cta_text: match?.cta_text ?? '',
                    secondary_cta_text: match?.secondary_cta_text ?? '',
                },
            ];
        }),
    );
}

export default function BannerFormPage({
    banner,
    languages = [],
}: {
    banner?: Banner;
    languages?: LanguageOption[];
}) {
    const defaultLangId = languages[0]?.id ?? 1;
    const [activeLangId, setActiveLangId] = useState<number>(defaultLangId);
    const [imagePreview, setImagePreview] = useState<string>(
        banner?.image_path ?? '',
    );

    const form = useForm<BannerForm>({
        image_path: banner?.image_path ?? '',
        video_path: banner?.video_path ?? '',
        media_type: banner?.media_type ?? 'image',
        cta_link: banner?.cta_link ?? '',
        secondary_cta_link: banner?.secondary_cta_link ?? '',
        is_active: banner?.is_active ?? true,
        sort_order: banner?.sort_order ?? 0,
        translations: buildInitialTranslations(languages, banner),
    });

    const editing = banner !== undefined;

    function handleTranslationChange(
        field: keyof FormTranslationFields,
        value: string,
    ) {
        form.setData('translations', {
            ...form.data.translations,
            [activeLangId]: {
                ...form.data.translations[activeLangId],
                [field]: value,
            },
        });
    }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            translations: languages.map((language) => ({
                language_id: language.id,
                title: data.translations[language.id]?.title ?? '',
                subtitle: data.translations[language.id]?.subtitle || null,
                eyebrow: data.translations[language.id]?.eyebrow || null,
                cta_text: data.translations[language.id]?.cta_text || null,
                secondary_cta_text:
                    data.translations[language.id]?.secondary_cta_text || null,
            })),
        }));

        if (editing) {
            form.put(bannersRoutes.update.url(banner.id));
        } else {
            form.post(bannersRoutes.store.url());
        }
    }

    const currentTrans = form.data.translations[activeLangId] ?? {
        title: '',
        subtitle: '',
        eyebrow: '',
        cta_text: '',
        secondary_cta_text: '',
    };

    return (
        <>
            <Head title={editing ? 'Ubah Banner Hero' : 'Tambah Banner Hero'} />
            <div className="space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        {editing ? 'Ubah Banner Hero' : 'Tambah Banner Hero'}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Konfigurasi poster grafis, judul, dan tombol aksi untuk
                        slide beranda.
                    </p>
                </div>

                <form onSubmit={submit} className="max-w-3xl space-y-6">
                    {/* Media Visual Poster */}
                    <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
                        <h2 className="text-base font-semibold text-foreground">
                            1. Visual Media Poster (Landscape)
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            Disarankan menggunakan gambar poster beresolusi
                            1600×680px atau rasio 16:7 untuk hasil paling tajam.
                        </p>

                        <div className="space-y-2">
                            <Label>Gambar Poster Banner</Label>
                            {imagePreview !== '' && (
                                <img
                                    src={imagePreview}
                                    alt=""
                                    className="aspect-[16/7] w-full rounded-md border object-cover"
                                />
                            )}
                            <MediaPicker
                                onPick={(_mediaId, url) => {
                                    form.setData('image_path', url);
                                    setImagePreview(url);
                                }}
                            />
                            <InputError message={form.errors.image_path} />
                        </div>
                    </div>

                    {/* Konten Multi-Bahasa */}
                    <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-semibold text-foreground">
                                2. Teks & Keterangan Banner
                            </h2>
                        </div>

                        {languages.length > 1 && (
                            <div className="flex items-center gap-2 border-b border-border pb-3">
                                {languages.map((lang) => (
                                    <Button
                                        key={lang.id}
                                        type="button"
                                        size="sm"
                                        variant={
                                            activeLangId === lang.id
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() => setActiveLangId(lang.id)}
                                    >
                                        {lang.name} ({lang.code.toUpperCase()})
                                    </Button>
                                ))}
                            </div>
                        )}

                        <div className="space-y-4 pt-1">
                            <div className="space-y-2">
                                <Label htmlFor="title">
                                    Judul Banner{' '}
                                    <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="title"
                                    value={currentTrans.title}
                                    onChange={(e) =>
                                        handleTranslationChange(
                                            'title',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Maklumat Pelayanan / Pendaftaran e-Court Modern"
                                    required
                                />
                                <InputError
                                    message={
                                        form.errors[
                                            'translations.0.title' as keyof typeof form.errors
                                        ]
                                    }
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="eyebrow">
                                    Label Kategori / Eyebrow (Opsional)
                                </Label>
                                <Input
                                    id="eyebrow"
                                    value={currentTrans.eyebrow}
                                    onChange={(e) =>
                                        handleTranslationChange(
                                            'eyebrow',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: MAKLUMAT PELAYANAN / LAYANAN PRIORITAS / WBK 2026"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="subtitle">
                                    Subjudul / Ringkasan (Opsional)
                                </Label>
                                <textarea
                                    id="subtitle"
                                    rows={3}
                                    className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                                    value={currentTrans.subtitle}
                                    onChange={(e) =>
                                        handleTranslationChange(
                                            'subtitle',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Ringkasan penjelasan pengumuman atau layanan..."
                                />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="cta_text">
                                        Label Tombol Aksi Utama
                                    </Label>
                                    <Input
                                        id="cta_text"
                                        value={currentTrans.cta_text}
                                        onChange={(e) =>
                                            handleTranslationChange(
                                                'cta_text',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Lihat Lebih Lanjut / Ajukan Sekarang"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="secondary_cta_text">
                                        Label Tombol Sekunder (Opsional)
                                    </Label>
                                    <Input
                                        id="secondary_cta_text"
                                        value={currentTrans.secondary_cta_text}
                                        onChange={(e) =>
                                            handleTranslationChange(
                                                'secondary_cta_text',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Cek Informasi Perkara"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tautan CTA & Pengaturan */}
                    <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
                        <h2 className="text-base font-semibold text-foreground">
                            3. Tautan Aksi & Pengaturan Slide
                        </h2>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="cta_link">
                                    Tautan Tombol Utama (URL)
                                </Label>
                                <Input
                                    id="cta_link"
                                    value={form.data.cta_link}
                                    onChange={(e) =>
                                        form.setData('cta_link', e.target.value)
                                    }
                                    placeholder="https://... atau /page/pengumuman-posbakum"
                                />
                                <InputError message={form.errors.cta_link} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="secondary_cta_link">
                                    Tautan Tombol Sekunder (Opsional)
                                </Label>
                                <Input
                                    id="secondary_cta_link"
                                    value={form.data.secondary_cta_link}
                                    onChange={(e) =>
                                        form.setData(
                                            'secondary_cta_link',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="https://... atau #kontak"
                                />
                                <InputError
                                    message={form.errors.secondary_cta_link}
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 border-t border-border/80 pt-2 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="sort_order">
                                    Urutan Tampil (Nomor)
                                </Label>
                                <Input
                                    id="sort_order"
                                    type="number"
                                    min={0}
                                    value={form.data.sort_order}
                                    onChange={(e) =>
                                        form.setData(
                                            'sort_order',
                                            Number(e.target.value),
                                        )
                                    }
                                />
                                <InputError message={form.errors.sort_order} />
                            </div>

                            <div className="flex items-center space-x-2 pt-8">
                                <Checkbox
                                    id="is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'is_active',
                                            Boolean(checked),
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="is_active"
                                    className="cursor-pointer font-medium"
                                >
                                    Aktifkan banner ini di beranda
                                </Label>
                            </div>
                        </div>
                    </div>

                    {/* Tombol Simpan & Batal */}
                    <div className="flex items-center gap-3 pt-2">
                        <Button type="submit" disabled={form.processing}>
                            {editing ? 'Simpan Perubahan' : 'Tambah Banner'}
                        </Button>
                        <Button variant="outline" asChild>
                            <a href={bannersRoutes.index.url()}>Batal</a>
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

BannerFormPage.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Banner Hero', href: bannersIndex() },
        { title: 'Form Banner', href: '#' },
    ],
};
