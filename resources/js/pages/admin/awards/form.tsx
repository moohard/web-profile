import { Head, useForm } from '@inertiajs/react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import awardsRoutes from '@/routes/admin/awards';

type AwardTranslation = {
    language_id: number;
    title: string;
    description: string | null;
};

type Award = {
    id: number;
    image_path: string | null;
    year: number | null;
    link: string | null;
    sort_order: number;
    translations: AwardTranslation[];
};

type TranslationFormState = {
    title: string;
    description: string;
};

type AwardForm = {
    image_path: string;
    year: number | null;
    link: string;
    sort_order: number;
    translations: Record<number, TranslationFormState>;
};

function buildInitialTranslations(
    languages: LanguageOption[],
    award?: Award,
): Record<number, TranslationFormState> {
    return Object.fromEntries(
        languages.map((language) => {
            const existing = award?.translations.find(
                (translation) => translation.language_id === language.id,
            );

            return [
                language.id,
                {
                    title: existing?.title ?? '',
                    description: existing?.description ?? '',
                },
            ];
        }),
    );
}

export default function AwardForm({
    award,
    languages = [],
}: {
    award?: Award;
    languages?: LanguageOption[];
}) {
    const form = useForm<AwardForm>({
        image_path: award?.image_path ?? '',
        year: award?.year ?? null,
        link: award?.link ?? '',
        sort_order: award?.sort_order ?? 0,
        translations: buildInitialTranslations(languages, award),
    });
    const editing = award !== undefined;

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            translations: languages.map((language) => ({
                language_id: language.id,
                title: data.translations[language.id]?.title ?? '',
                description:
                    data.translations[language.id]?.description || null,
            })),
        }));

        if (editing) {
            form.put(awardsRoutes.update.url(award.id));
        } else {
            form.post(awardsRoutes.store.url());
        }
    }

    return (
        <>
            <Head title={editing ? 'Ubah Penghargaan' : 'Tambah Penghargaan'} />
            <div className="space-y-6 p-6">
                <h1 className="text-2xl font-semibold">
                    {editing ? 'Ubah penghargaan' : 'Tambah penghargaan'}
                </h1>
                <form onSubmit={submit} className="max-w-2xl space-y-4">
                    <LanguageTabs
                        languages={languages}
                        idPrefix="award"
                        renderPanel={(language) => (
                            <div className="space-y-3">
                                <Field
                                    label={`Judul (${language.code})`}
                                    id={`award-title-${language.id}`}
                                    value={
                                        form.data.translations[language.id]
                                            ?.title ?? ''
                                    }
                                    onChange={(value) =>
                                        form.setData('translations', {
                                            ...form.data.translations,
                                            [language.id]: {
                                                ...form.data.translations[
                                                    language.id
                                                ],
                                                title: value,
                                            },
                                        })
                                    }
                                    error={
                                        (form.errors as Record<string, string>)[
                                            `translations.${languages.findIndex((entry) => entry.id === language.id)}.title`
                                        ]
                                    }
                                />
                                <div className="space-y-1">
                                    <Label
                                        htmlFor={`award-description-${language.id}`}
                                    >
                                        Deskripsi ({language.code})
                                    </Label>
                                    <textarea
                                        id={`award-description-${language.id}`}
                                        value={
                                            form.data.translations[language.id]
                                                ?.description ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData('translations', {
                                                ...form.data.translations,
                                                [language.id]: {
                                                    ...form.data.translations[
                                                        language.id
                                                    ],
                                                    description:
                                                        event.target.value,
                                                },
                                            })
                                        }
                                        className="min-h-24 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs"
                                    />
                                </div>
                            </div>
                        )}
                    />
                    <MediaField
                        value={form.data.image_path}
                        onPick={(url) => form.setData('image_path', url)}
                        error={form.errors.image_path}
                    />
                    <Field
                        label="Tahun"
                        id="year"
                        type="number"
                        value={form.data.year ?? ''}
                        onChange={(value) =>
                            form.setData(
                                'year',
                                value === '' ? null : Number(value),
                            )
                        }
                        error={form.errors.year}
                    />
                    <Field
                        label="Tautan"
                        id="link"
                        value={form.data.link}
                        onChange={(value) => form.setData('link', value)}
                        error={form.errors.link}
                    />
                    <Field
                        label="Urutan"
                        id="sort_order"
                        type="number"
                        value={form.data.sort_order}
                        onChange={(value) =>
                            form.setData('sort_order', Number(value) || 0)
                        }
                        error={form.errors.sort_order}
                    />
                    <Actions
                        processing={form.processing}
                        href={awardsRoutes.index.url()}
                    />
                </form>
            </div>
        </>
    );
}

function Field({
    label,
    id,
    value,
    onChange,
    error,
    type = 'text',
}: {
    label: string;
    id: string;
    value: string | number;
    onChange: (value: string) => void;
    error?: string;
    type?: string;
}) {
    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                type={type}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
            <InputError message={error} />
        </div>
    );
}

function MediaField({
    value,
    onPick,
    error,
}: {
    value: string;
    onPick: (url: string) => void;
    error?: string;
}) {
    return (
        <div className="space-y-2">
            <Label>Gambar</Label>
            <div className="flex items-center gap-3">
                <MediaPicker onPick={(_, url) => onPick(url)} />
                {value && (
                    <img
                        src={value}
                        alt="Pratinjau gambar"
                        className="h-16 w-16 rounded object-cover"
                    />
                )}
            </div>
            <InputError message={error} />
        </div>
    );
}

function Actions({ processing, href }: { processing: boolean; href: string }) {
    return (
        <div className="flex gap-2">
            <Button type="submit" disabled={processing}>
                {processing ? 'Menyimpan…' : 'Simpan'}
            </Button>
            <Button variant="outline" asChild>
                <a href={href}>Batal</a>
            </Button>
        </div>
    );
}
