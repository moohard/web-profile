import { Head, useForm } from '@inertiajs/react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import integrityZonesRoutes from '@/routes/admin/integrity-zones';

type IntegrityZoneTranslation = {
    language_id: number;
    title: string;
};

type IntegrityZone = {
    id: number;
    image_path: string | null;
    link: string | null;
    sort_order: number;
    translations: IntegrityZoneTranslation[];
};

type IntegrityZoneForm = {
    image_path: string;
    link: string;
    sort_order: number;
    translations: Record<number, string>;
};

function buildInitialTranslations(
    languages: LanguageOption[],
    integrityZone?: IntegrityZone,
): Record<number, string> {
    return Object.fromEntries(
        languages.map((language) => [
            language.id,
            integrityZone?.translations.find(
                (translation) => translation.language_id === language.id,
            )?.title ?? '',
        ]),
    );
}

export default function IntegrityZoneForm({
    integrityZone,
    languages = [],
}: {
    integrityZone?: IntegrityZone;
    languages?: LanguageOption[];
}) {
    const form = useForm<IntegrityZoneForm>({
        image_path: integrityZone?.image_path ?? '',
        link: integrityZone?.link ?? '',
        sort_order: integrityZone?.sort_order ?? 0,
        translations: buildInitialTranslations(languages, integrityZone),
    });
    const editing = integrityZone !== undefined;

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            translations: languages.map((language) => ({
                language_id: language.id,
                title: data.translations[language.id] ?? '',
            })),
        }));

        if (editing) {
            form.put(integrityZonesRoutes.update.url(integrityZone.id));
        } else {
            form.post(integrityZonesRoutes.store.url());
        }
    }

    return (
        <>
            <Head
                title={
                    editing ? 'Ubah Zona Integritas' : 'Tambah Zona Integritas'
                }
            />
            <div className="space-y-6 p-6">
                <h1 className="text-2xl font-semibold">
                    {editing
                        ? 'Ubah zona integritas'
                        : 'Tambah zona integritas'}
                </h1>
                <form onSubmit={submit} className="max-w-2xl space-y-4">
                    <LanguageTabs
                        languages={languages}
                        values={form.data.translations}
                        errors={{}}
                        onChange={(languageId, value) =>
                            form.setData('translations', {
                                ...form.data.translations,
                                [languageId]: value,
                            })
                        }
                        idPrefix="integrity-zone"
                    />
                    <MediaField
                        value={form.data.image_path}
                        onPick={(url) => form.setData('image_path', url)}
                        error={form.errors.image_path}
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
                        href={integrityZonesRoutes.index.url()}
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
