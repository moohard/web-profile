import { MediaPicker } from '@/components/media/media-picker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Field } from './field';
import { mediaPathFromUrl } from './helpers';
import type { SettingsFormApi, SiteSettings } from './types';

/** Blok hero beranda: media, judul, subjudul, dan tombol CTA. */
export function HeroCard({ form }: { form: SettingsFormApi }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Hero beranda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                    <Checkbox
                        id="hero_enabled"
                        checked={form.data.hero_enabled}
                        onCheckedChange={(checked) =>
                            form.setData('hero_enabled', checked === true)
                        }
                    />
                    <Label htmlFor="hero_enabled">Aktifkan hero beranda</Label>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    <Field
                        label="Tipe media"
                        id="hero_media_type"
                        error={form.errors.hero_media_type}
                    >
                        <select
                            id="hero_media_type"
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                            value={form.data.hero_media_type}
                            onChange={(event) =>
                                form.setData(
                                    'hero_media_type',
                                    event.target
                                        .value as SiteSettings['hero_media_type'],
                                )
                            }
                        >
                            <option value="image">Gambar</option>
                            <option value="video">Video</option>
                        </select>
                    </Field>
                    <Field
                        label="Media hero"
                        id="hero_media_path"
                        error={form.errors.hero_media_path}
                    >
                        <div className="flex gap-2">
                            <Input
                                id="hero_media_path"
                                value={form.data.hero_media_path ?? ''}
                                onChange={(event) =>
                                    form.setData(
                                        'hero_media_path',
                                        event.target.value || null,
                                    )
                                }
                                placeholder="/storage/hero.jpg"
                            />
                            <MediaPicker
                                onPick={(_, url) =>
                                    form.setData(
                                        'hero_media_path',
                                        mediaPathFromUrl(url),
                                    )
                                }
                            />
                        </div>
                    </Field>
                </div>
                <Field
                    label="Judul hero"
                    id="hero_heading"
                    error={form.errors.hero_heading}
                >
                    <Input
                        id="hero_heading"
                        value={form.data.hero_heading ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'hero_heading',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Subjudul hero"
                    id="hero_subheading"
                    error={form.errors.hero_subheading}
                >
                    <textarea
                        id="hero_subheading"
                        rows={3}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.data.hero_subheading ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'hero_subheading',
                                event.target.value || null,
                            )
                        }
                    />
                </Field>
                <div className="grid gap-4 md:grid-cols-2">
                    <Field
                        label="Teks CTA"
                        id="hero_cta_text"
                        error={form.errors.hero_cta_text}
                    >
                        <Input
                            id="hero_cta_text"
                            value={form.data.hero_cta_text ?? ''}
                            onChange={(event) =>
                                form.setData(
                                    'hero_cta_text',
                                    event.target.value || null,
                                )
                            }
                        />
                    </Field>
                    <Field
                        label="Tautan CTA"
                        id="hero_cta_link"
                        error={form.errors.hero_cta_link}
                    >
                        <Input
                            id="hero_cta_link"
                            value={form.data.hero_cta_link ?? ''}
                            onChange={(event) =>
                                form.setData(
                                    'hero_cta_link',
                                    event.target.value || null,
                                )
                            }
                            placeholder="/layanan atau https://..."
                        />
                    </Field>
                </div>
            </CardContent>
        </Card>
    );
}
