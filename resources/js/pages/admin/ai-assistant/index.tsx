import { Head, useForm } from '@inertiajs/react';
import { Cpu, PenTool, Save } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes/admin';
import aiAssistantRoutes from '@/routes/admin/ai-assistant';
import { update as updateAiConfig } from '@/routes/admin/settings/ai';

type AiConfigCard = {
    task: string;
    label: string;
    base_url: string;
    model: string;
    system_prompt: string;
    enabled: boolean;
    has_key: boolean;
};

type WritingStyleItem = {
    id: number;
    name: string;
    prompt: string | null;
    is_in_use: boolean;
};

function WritingStyleEditorCard({ style }: { style: WritingStyleItem }) {
    const form = useForm({
        name: style.name,
        prompt: style.prompt ?? '',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.put(aiAssistantRoutes.writingStyles.update.url(style.id), {
            preserveScroll: true,
        });
    }

    return (
        <Card>
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{style.name}</CardTitle>
                    {style.is_in_use && (
                        <Badge variant="secondary">
                            Digunakan jenis konten
                        </Badge>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-3">
                    <div className="space-y-1">
                        <Label htmlFor={`ws-name-${style.id}`}>
                            Nama gaya bahasa
                        </Label>
                        <Input
                            id={`ws-name-${style.id}`}
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor={`ws-prompt-${style.id}`}>
                            Pedoman penulisan untuk Asisten AI
                        </Label>
                        <textarea
                            id={`ws-prompt-${style.id}`}
                            rows={3}
                            value={form.data.prompt}
                            onChange={(e) =>
                                form.setData('prompt', e.target.value)
                            }
                            placeholder="Contoh: Gunakan bahasa Indonesia baku, sopan, lugas, dan mudah dipahami masyarakat pencari keadilan."
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                        <InputError message={form.errors.prompt} />
                    </div>
                    <div className="flex justify-end">
                        <Button
                            type="submit"
                            size="sm"
                            disabled={form.processing}
                        >
                            <Save className="size-3.5" aria-hidden="true" />
                            {form.processing
                                ? 'Menyimpan…'
                                : 'Simpan gaya bahasa'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

function ProviderConfigCard({ config }: { config: AiConfigCard }) {
    const form = useForm({
        base_url: config.base_url,
        model: config.model,
        system_prompt: config.system_prompt,
        enabled: config.enabled,
        api_key: '',
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.put(updateAiConfig.url(config.task), {
            preserveScroll: true,
            onSuccess: () => form.reset('api_key'),
        });
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">{config.label}</CardTitle>
                <CardDescription>
                    Kode tugas internal: <code>{config.task}</code>
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-3">
                    <div className="space-y-1">
                        <Label htmlFor={`ai-url-${config.task}`}>
                            Alamat Endpoint (Base URL)
                        </Label>
                        <Input
                            id={`ai-url-${config.task}`}
                            value={form.data.base_url}
                            onChange={(e) =>
                                form.setData('base_url', e.target.value)
                            }
                            placeholder="https://api.openai.com/v1"
                        />
                        <InputError message={form.errors.base_url} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor={`ai-model-${config.task}`}>
                            Nama Model
                        </Label>
                        <Input
                            id={`ai-model-${config.task}`}
                            value={form.data.model}
                            onChange={(e) =>
                                form.setData('model', e.target.value)
                            }
                        />
                        <InputError message={form.errors.model} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor={`ai-key-${config.task}`}>API Key</Label>
                        <Input
                            id={`ai-key-${config.task}`}
                            type="password"
                            value={form.data.api_key}
                            onChange={(e) =>
                                form.setData('api_key', e.target.value)
                            }
                            placeholder={
                                config.has_key
                                    ? '•••••••• (tersimpan aman — kosongkan jika tidak diganti)'
                                    : 'Masukkan kunci API provider'
                            }
                            autoComplete="off"
                        />
                        <InputError message={form.errors.api_key} />
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor={`ai-prompt-${config.task}`}>
                            Instruksi Sistem Dasar
                        </Label>
                        <textarea
                            id={`ai-prompt-${config.task}`}
                            rows={3}
                            value={form.data.system_prompt}
                            onChange={(e) =>
                                form.setData('system_prompt', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                        <InputError message={form.errors.system_prompt} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2">
                            <Checkbox
                                id={`ai-enabled-${config.task}`}
                                checked={form.data.enabled}
                                onCheckedChange={(checked) =>
                                    form.setData('enabled', checked === true)
                                }
                            />
                            <Label htmlFor={`ai-enabled-${config.task}`}>
                                Aktifkan fitur ini
                            </Label>
                        </div>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={form.processing}
                        >
                            {form.processing
                                ? 'Menyimpan…'
                                : 'Simpan konfigurasi'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

export default function AiAssistantIndex({
    canManageProviders,
    configs,
    writingStyles,
}: {
    canManageProviders: boolean;
    configs: AiConfigCard[] | null;
    writingStyles: WritingStyleItem[];
}) {
    return (
        <>
            <Head title="Asisten AI" />
            <div className="space-y-8 p-6">
                <div>
                    <h1 className="text-2xl font-semibold">Asisten AI</h1>
                    <p className="text-sm text-muted-foreground">
                        Kelola gaya penulisan konten agar bantuan koreksi dan
                        terjemahan AI tetap selaras dengan standar komunikasi
                        resmi instansi.
                    </p>
                </div>

                <section className="space-y-4">
                    <div className="flex items-center gap-2">
                        <PenTool className="size-5 text-primary" />
                        <div>
                            <h2 className="text-lg font-semibold">
                                Gaya Bahasa Penulisan
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Pedoman bahasa ini dipakai saat editor menekan
                                tombol "Koreksi dengan AI" pada berita,
                                pengumuman, maupun halaman.
                            </p>
                        </div>
                    </div>

                    {writingStyles.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Belum ada gaya bahasa terdaftar.
                        </p>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {writingStyles.map((style) => (
                                <WritingStyleEditorCard
                                    key={style.id}
                                    style={style}
                                />
                            ))}
                        </div>
                    )}
                </section>

                {canManageProviders && configs !== null && (
                    <section
                        data-testid="ai-provider-configs"
                        className="space-y-4 border-t pt-6"
                    >
                        <div className="flex items-center gap-2">
                            <Cpu className="size-5 text-primary" />
                            <div>
                                <h2 className="text-lg font-semibold">
                                    Koneksi Provider & Tugas AI (Khusus Admin
                                    Sistem)
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Pengaturan teknis endpoint, model, dan kunci
                                    API terenkripsi per tugas AI.
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            {configs.map((cfg) => (
                                <ProviderConfigCard
                                    key={cfg.task}
                                    config={cfg}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}

AiAssistantIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Asisten AI', href: aiAssistantRoutes.index() },
    ],
};
