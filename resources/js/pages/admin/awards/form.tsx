import { Head, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import awardsRoutes from '@/routes/admin/awards';

type Award = {
    id: number;
    title: string;
    description: string | null;
    image_path: string | null;
    year: number | null;
    link: string | null;
    sort_order: number;
};
type AwardForm = {
    title: string;
    description: string;
    image_path: string;
    year: number | null;
    link: string;
    sort_order: number;
};

export default function AwardForm({ award }: { award?: Award }) {
    const form = useForm<AwardForm>({
        title: award?.title ?? '',
        description: award?.description ?? '',
        image_path: award?.image_path ?? '',
        year: award?.year ?? null,
        link: award?.link ?? '',
        sort_order: award?.sort_order ?? 0,
    });
    const editing = award !== undefined;
    function submit(event: React.FormEvent) {
        event.preventDefault();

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
                    <Field
                        label="Judul"
                        id="title"
                        value={form.data.title}
                        onChange={(value) => form.setData('title', value)}
                        error={form.errors.title}
                    />
                    <div className="space-y-1">
                        <Label htmlFor="description">Deskripsi</Label>
                        <textarea
                            id="description"
                            value={form.data.description}
                            onChange={(
                                event: React.ChangeEvent<HTMLTextAreaElement>,
                            ) =>
                                form.setData('description', event.target.value)
                            }
                            className="min-h-24 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs"
                        />
                        <InputError message={form.errors.description} />
                    </div>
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
