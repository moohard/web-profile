import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import type { SeoSettings, SettingsFormApi } from './types';

/** Meta default SEO dan Open Graph. */
export function SeoCard({ form }: { form: SettingsFormApi }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>SEO</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <Field
                    label="Judul meta default"
                    id="default_meta_title"
                    error={form.errors.default_meta_title}
                >
                    <Input
                        id="default_meta_title"
                        value={form.data.default_meta_title ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'default_meta_title',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Deskripsi meta default"
                    id="default_meta_description"
                    error={form.errors.default_meta_description}
                >
                    <textarea
                        id="default_meta_description"
                        rows={3}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.data.default_meta_description ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'default_meta_description',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Path gambar Open Graph"
                    id="og_default_image_path"
                    error={form.errors.og_default_image_path}
                >
                    <Input
                        id="og_default_image_path"
                        value={form.data.og_default_image_path ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'og_default_image_path',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Tipe Open Graph"
                    id="default_og_type"
                    error={form.errors.default_og_type}
                >
                    <select
                        id="default_og_type"
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                        value={form.data.default_og_type}
                        onChange={(event) =>
                            form.setData(
                                'default_og_type',
                                event.target
                                    .value as SeoSettings['default_og_type'],
                            )
                        }
                    >
                        <option value="website">Website</option>
                        <option value="article">Article</option>
                        <option value="profile">Profile</option>
                    </select>
                </Field>
            </CardContent>
        </Card>
    );
}
