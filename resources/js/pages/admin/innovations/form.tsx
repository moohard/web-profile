import { Head, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import innovationsRoutes from '@/routes/admin/innovations';

type Innovation = {
    id: number;
    title: string;
    icon: string;
    link: string | null;
    sort_order: number;
};
type InnovationForm = {
    title: string;
    icon: string;
    link: string;
    sort_order: number;
};

export default function InnovationForm({
    innovation,
}: {
    innovation?: Innovation;
}) {
    const form = useForm<InnovationForm>({
        title: innovation?.title ?? '',
        icon: innovation?.icon ?? '',
        link: innovation?.link ?? '',
        sort_order: innovation?.sort_order ?? 0,
    });
    const editing = innovation !== undefined;
    function submit(event: React.FormEvent) {
        event.preventDefault();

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
                    <Field
                        label="Judul"
                        id="title"
                        value={form.data.title}
                        onChange={(value) => form.setData('title', value)}
                        error={form.errors.title}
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
                    <div className="flex gap-2">
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan…' : 'Simpan'}
                        </Button>
                        <Button variant="outline" asChild>
                            <a href={innovationsRoutes.index.url()}>Batal</a>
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
