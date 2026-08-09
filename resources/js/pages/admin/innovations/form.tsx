import { Head, useForm } from '@inertiajs/react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import innovationsRoutes from '@/routes/admin/innovations';

type InnovationTranslation = {
    language_id: number;
    title: string;
};

type Innovation = {
    id: number;
    icon: string;
    link: string | null;
    sort_order: number;
    translations: InnovationTranslation[];
};

type InnovationForm = {
    icon: string;
    link: string;
    sort_order: number;
    translations: Record<number, string>;
};

function buildInitialTranslations(
    languages: LanguageOption[],
    innovation?: Innovation,
): Record<number, string> {
    return Object.fromEntries(
        languages.map((language) => [
            language.id,
            innovation?.translations.find(
                (translation) => translation.language_id === language.id,
            )?.title ?? '',
        ]),
    );
}

export default function InnovationForm({
    innovation,
    languages = [],
}: {
    innovation?: Innovation;
    languages?: LanguageOption[];
}) {
    const form = useForm<InnovationForm>({
        icon: innovation?.icon ?? '',
        link: innovation?.link ?? '',
        sort_order: innovation?.sort_order ?? 0,
        translations: buildInitialTranslations(languages, innovation),
    });
    const editing = innovation !== undefined;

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
            form.put(innovationsRoutes.update.url(innovation.id));
        } else {
            form.post(innovationsRoutes.store.url());
        }
    }

    return (
        <>
            <Head title={editing ? 'Ubah Inovasi' : 'Tambah Inovasi'} />
            <div className="space-y-6 p-6">
                <h1 className="text-2xl font-semibold">
                    {editing ? 'Ubah inovasi' : 'Tambah inovasi'}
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
                        idPrefix="innovation"
                    />
                    <Field
                        label="Nama ikon Lucide"
                        id="icon"
                        value={form.data.icon}
                        onChange={(value) => form.setData('icon', value)}
                        error={form.errors.icon}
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
                        href={innovationsRoutes.index.url()}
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
