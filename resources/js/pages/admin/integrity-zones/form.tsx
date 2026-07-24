import { Head, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import integrityZonesRoutes from '@/routes/admin/integrity-zones';

type IntegrityZone = {
    id: number;
    title: string;
    image_path: string | null;
    link: string | null;
    sort_order: number;
};
type IntegrityZoneForm = {
    title: string;
    image_path: string;
    link: string;
    sort_order: number;
};

export default function IntegrityZoneForm({
    integrityZone,
}: {
    integrityZone?: IntegrityZone;
}) {
    const form = useForm<IntegrityZoneForm>({
        title: integrityZone?.title ?? '',
        image_path: integrityZone?.image_path ?? '',
        link: integrityZone?.link ?? '',
        sort_order: integrityZone?.sort_order ?? 0,
    });
    const editing = integrityZone !== undefined;
    function submit(event: React.FormEvent) {
        event.preventDefault();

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
                    <Field
                        label="Judul"
                        id="title"
                        value={form.data.title}
                        onChange={(value) => form.setData('title', value)}
                        error={form.errors.title}
                    />
                    <div className="space-y-2">
                        <Label>Gambar</Label>
                        <div className="flex items-center gap-3">
                            <MediaPicker
                                onPick={(_, url) =>
                                    form.setData('image_path', url)
                                }
                            />
                            {form.data.image_path && (
                                <img
                                    src={form.data.image_path}
                                    alt="Pratinjau gambar"
                                    className="h-16 w-16 rounded object-cover"
                                />
                            )}
                        </div>
                        <InputError message={form.errors.image_path} />
                    </div>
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
                    <div className="flex gap-2">
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan'}
                        </Button>
                        <Button variant="outline" asChild>
                            <a href={integrityZonesRoutes.index.url()}>Batal</a>
                        </Button>
                    </div>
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
