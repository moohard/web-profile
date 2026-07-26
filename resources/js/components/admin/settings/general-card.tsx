import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import type { SettingsFormApi } from './types';

/** Identitas dasar situs: nama, logo, dan favicon. */
export function GeneralCard({ form }: { form: SettingsFormApi }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Umum</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
                <Field
                    label="Nama situs"
                    id="site_name"
                    error={form.errors.site_name}
                >
                    <Input
                        id="site_name"
                        value={form.data.site_name}
                        onChange={(event) =>
                            form.setData('site_name', event.target.value)
                        }
                    />
                </Field>
                <Field
                    label="Path logo"
                    id="logo_path"
                    error={form.errors.logo_path}
                >
                    <Input
                        id="logo_path"
                        value={form.data.logo_path ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'logo_path',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Path favicon"
                    id="favicon_path"
                    error={form.errors.favicon_path}
                >
                    <Input
                        id="favicon_path"
                        value={form.data.favicon_path ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'favicon_path',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
            </CardContent>
        </Card>
    );
}
