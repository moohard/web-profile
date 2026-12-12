import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Field } from './field';
import { localeScalarErrors, mediaPathFromUrl } from './helpers';
import type { SettingsFormApi, SiteSettings } from './types';

/** Blok hero beranda: media, judul/subjudul per bahasa, dan tombol CTA. */
export function HeroCard({
    form,
    languages,
}: {
    form: SettingsFormApi;
    languages: LanguageOption[];
}) {
    const formErrors = form.errors as Record<string, string | undefined>;
    const headingErrors = localeScalarErrors(
        languages,
        formErrors,
        'hero_heading',
    );
    const subheadingErrors = localeScalarErrors(
        languages,
        formErrors,
        'hero_subheading',
    );
    const ctaTextErrors = localeScalarErrors(
        languages,
        formErrors,
        'hero_cta_text',
    );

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

                <LanguageTabs
                    languages={languages}
                    idPrefix="hero"
                    renderPanel={(language) => (
                        <div className="space-y-4">
                            <Field
                                label={`Judul hero (${language.code})`}
                                id={`hero-heading-${language.id}`}
                                error={headingErrors[language.id]}
                            >
                                <Input
                                    id={`hero-heading-${language.id}`}
                                    value={
                                        form.data.hero_heading[language.id] ??
                                        ''
                                    }
                                    onChange={(event) =>
                                        form.setData('hero_heading', {
                                            ...form.data.hero_heading,
                                            [language.id]: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                            <Field
                                label={`Subjudul hero (${language.code})`}
                                id={`hero-subheading-${language.id}`}
                                error={subheadingErrors[language.id]}
                            >
                                <textarea
                                    id={`hero-subheading-${language.id}`}
                                    rows={3}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={
                                        form.data.hero_subheading[
                                            language.id
                                        ] ?? ''
                                    }
                                    onChange={(event) =>
                                        form.setData('hero_subheading', {
                                            ...form.data.hero_subheading,
                                            [language.id]: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                            <Field
                                label={`Teks CTA (${language.code})`}
                                id={`hero-cta-text-${language.id}`}
                                error={ctaTextErrors[language.id]}
                            >
                                <Input
                                    id={`hero-cta-text-${language.id}`}
                                    value={
                                        form.data.hero_cta_text[language.id] ??
                                        ''
                                    }
                                    onChange={(event) =>
                                        form.setData('hero_cta_text', {
                                            ...form.data.hero_cta_text,
                                            [language.id]: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                        </div>
                    )}
                />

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
                <InputError message={form.errors.hero_heading as string} />
            </CardContent>
        </Card>
    );
}
