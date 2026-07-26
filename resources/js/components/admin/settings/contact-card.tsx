import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import type { SettingsFormApi } from './types';

/** Platform sosial yang ditampilkan sebagai kolom URL. */
const socialPlatforms = ['instagram', 'facebook', 'x', 'youtube', 'linkedin'];

/** Alamat, kontak, peta, dan tautan media sosial. */
export function ContactCard({ form }: { form: SettingsFormApi }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Kontak &amp; Sosial</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <Field label="Alamat" id="address" error={form.errors.address}>
                    <textarea
                        id="address"
                        rows={3}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.data.address ?? ''}
                        onChange={(event) =>
                            form.setData('address', event.target.value || null)
                        }
                    />
                </Field>
                <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Telepon" id="phone" error={form.errors.phone}>
                        <Input
                            id="phone"
                            value={form.data.phone}
                            onChange={(event) =>
                                form.setData('phone', event.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="Email publik"
                        id="email"
                        error={form.errors.email}
                    >
                        <Input
                            id="email"
                            type="email"
                            value={form.data.email ?? ''}
                            onChange={(event) =>
                                form.setData(
                                    'email',
                                    event.target.value || null,
                                )
                            }
                        />
                    </Field>
                </div>
                <Field
                    label="Email notifikasi kontak"
                    id="contact_notification_email"
                    error={form.errors.contact_notification_email}
                >
                    <Input
                        id="contact_notification_email"
                        type="email"
                        value={form.data.contact_notification_email ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'contact_notification_email',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Embed Google Maps"
                    id="maps_embed"
                    error={form.errors.maps_embed}
                >
                    <textarea
                        id="maps_embed"
                        rows={3}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.data.maps_embed ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'maps_embed',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <div className="grid gap-4 md:grid-cols-2">
                    {socialPlatforms.map((platform) => (
                        <Field
                            key={platform}
                            label={`URL ${platform}`}
                            id={`social-${platform}`}
                            error={
                                (form.errors as Record<string, string>)[
                                    `social_links.${platform}`
                                ]
                            }
                        >
                            <Input
                                id={`social-${platform}`}
                                type="url"
                                value={form.data.social_links[platform] ?? ''}
                                onChange={(event) =>
                                    form.setData('social_links', {
                                        ...form.data.social_links,
                                        [platform]: event.target.value,
                                    })
                                }
                            />
                        </Field>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
