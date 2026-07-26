import { Head, useForm } from '@inertiajs/react';
import type { ReactNode } from 'react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { MediaPicker } from '@/components/media/media-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes/admin';
import { update } from '@/routes/admin/settings';

type ServiceHourRow = {
    label: string;
    hours: string;
    note: string | null;
};

type SectionTextRow = {
    key: string;
    eyebrow: string | null;
    title: string | null;
    subtitle: string | null;
};

const SECTION_TEXT_LABELS: Record<string, string> = {
    quick_access: 'Akses cepat (atas hero)',
    news: 'Kabar & informasi (berita)',
    stats: 'Statistik kinerja',
    live_info: 'Transparansi perkara & sidang',
    hours_agenda: 'Jam pelayanan & agenda',
    documents: 'Unduh format berkas',
    innovations: 'Inovasi & aplikasi',
    integrity: 'Zona Integritas',
    awards: 'Predikat & penghargaan',
    survey: 'Survei layanan',
};

const SECTION_TEXT_ORDER = Object.keys(SECTION_TEXT_LABELS);

type SiteSettings = {
    site_name: string;
    logo_path: string | null;
    favicon_path: string | null;
    address: string | null;
    phone: string;
    email: string | null;
    social_links: Record<string, string>;
    maps_embed: string | null;
    contact_notification_email: string | null;
    hero_enabled: boolean;
    hero_media_type: 'image' | 'video';
    hero_media_path: string | null;
    hero_heading: string | null;
    hero_subheading: string | null;
    hero_cta_text: string | null;
    hero_cta_link: string | null;
    stats_perkara_masuk: number;
    stats_perkara_putus: number;
    stats_sidang_hari_ini: number;
    stats_kunjungan: number;
    announcement_ticker: string | null;
    service_hours: ServiceHourRow[];
    service_hours_note: string | null;
    survey_skm: number;
    survey_spak: number;
    survey_spkp: number;
    survey_respondents: number;
    survey_period: string | null;
    survey_url: string | null;
    direktori_putusan_url: string | null;
    ecourt_url: string | null;
    marquee_items: string[];
    homepage_section_texts: SectionTextRow[];
    retention_contact_months: number;
    retention_rating_months: number;
};

type SeoSettings = {
    default_meta_title: string | null;
    default_meta_description: string | null;
    og_default_image_path: string | null;
    default_og_type: 'website' | 'article' | 'profile';
};

type WhatsappSettings = {
    number: string;
    enabled: boolean;
    default_message: string;
};

type FooterText = {
    language_id: number;
    value: string;
};

type SiteSettingsForm = SiteSettings &
    SeoSettings & {
        footer_text: Record<number, string>;
        whatsapp_number: string;
        whatsapp_enabled: boolean;
        whatsapp_default_message: string;
    };

const socialPlatforms = ['instagram', 'facebook', 'x', 'youtube', 'linkedin'];

function mediaPathFromUrl(url: string): string {
    try {
        return new URL(url, window.location.origin).pathname;
    } catch {
        return url;
    }
}

function nonNegativeInteger(value: string): number {
    const parsedValue = Number.parseInt(value, 10);

    return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : 0;
}

function nonNegativeNumber(value: string): number {
    const parsedValue = Number.parseFloat(value);

    return Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : 0;
}

function emptyServiceHour(): ServiceHourRow {
    return { label: '', hours: '', note: null };
}

export default function SiteSettingsIndex({
    site,
    seo,
    footerText,
    whatsapp,
    languages,
}: {
    site: SiteSettings;
    seo: SeoSettings;
    footerText: FooterText[];
    whatsapp: WhatsappSettings;
    languages: LanguageOption[];
}) {
    const footerValues = Object.fromEntries(
        languages.map((language) => [
            language.id,
            footerText.find(
                (translation) => translation.language_id === language.id,
            )?.value ?? '',
        ]),
    );
    const form = useForm<SiteSettingsForm>({
        ...site,
        ...seo,
        social_links: { ...site.social_links },
        marquee_items: site.marquee_items ?? [],
        homepage_section_texts: SECTION_TEXT_ORDER.map((key) => {
            const existing = site.homepage_section_texts?.find(
                (row) => row.key === key,
            );

            return {
                key,
                eyebrow: existing?.eyebrow ?? '',
                title: existing?.title ?? '',
                subtitle: existing?.subtitle ?? '',
            };
        }),
        service_hours:
            site.service_hours?.length > 0
                ? site.service_hours.map((row) => ({
                      label: row.label ?? '',
                      hours: row.hours ?? '',
                      note: row.note ?? null,
                  }))
                : [emptyServiceHour()],
        footer_text: footerValues,
        whatsapp_number: whatsapp.number,
        whatsapp_enabled: whatsapp.enabled,
        whatsapp_default_message: whatsapp.default_message,
    });

    const footerErrors: Record<number, string | undefined> = {};
    languages.forEach((language, index) => {
        footerErrors[language.id] = (form.errors as Record<string, string>)[
            `footer_text.${index}.value`
        ];
    });

    function submit(event: { preventDefault(): void }) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            social_links: Object.fromEntries(
                Object.entries(data.social_links).filter(([, value]) => value),
            ),
            footer_text: languages.map((language) => ({
                language_id: language.id,
                value: data.footer_text[language.id] ?? '',
            })),
        }));
        form.put(update.url(), { preserveScroll: true });
    }

    return (
        <>
            <Head title="Pengaturan Situs" />
            <div className="space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-semibold">Pengaturan Situs</h1>
                    <p className="text-sm text-muted-foreground">
                        Kelola identitas, SEO, kontak, portal beranda, footer,
                        dan WhatsApp situs.
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-6">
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
                                        form.setData(
                                            'site_name',
                                            event.target.value,
                                        )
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
                                    value={
                                        form.data.default_meta_description ?? ''
                                    }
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
                                    value={
                                        form.data.og_default_image_path ?? ''
                                    }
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
                                        form.setData(
                                            'hero_enabled',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label htmlFor="hero_enabled">
                                    Aktifkan hero beranda
                                </Label>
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
                                            value={
                                                form.data.hero_media_path ?? ''
                                            }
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

                    <Card>
                        <CardHeader>
                            <CardTitle>Statistik beranda</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-2">
                            <Field
                                label="Perkara masuk"
                                id="stats_perkara_masuk"
                                error={form.errors.stats_perkara_masuk}
                            >
                                <Input
                                    id="stats_perkara_masuk"
                                    type="number"
                                    min="0"
                                    value={form.data.stats_perkara_masuk}
                                    onChange={(event) =>
                                        form.setData(
                                            'stats_perkara_masuk',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Perkara putus"
                                id="stats_perkara_putus"
                                error={form.errors.stats_perkara_putus}
                            >
                                <Input
                                    id="stats_perkara_putus"
                                    type="number"
                                    min="0"
                                    value={form.data.stats_perkara_putus}
                                    onChange={(event) =>
                                        form.setData(
                                            'stats_perkara_putus',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Sidang hari ini"
                                id="stats_sidang_hari_ini"
                                error={form.errors.stats_sidang_hari_ini}
                            >
                                <Input
                                    id="stats_sidang_hari_ini"
                                    type="number"
                                    min="0"
                                    value={form.data.stats_sidang_hari_ini}
                                    onChange={(event) =>
                                        form.setData(
                                            'stats_sidang_hari_ini',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Kunjungan"
                                id="stats_kunjungan"
                                error={form.errors.stats_kunjungan}
                            >
                                <Input
                                    id="stats_kunjungan"
                                    type="number"
                                    min="0"
                                    value={form.data.stats_kunjungan}
                                    onChange={(event) =>
                                        form.setData(
                                            'stats_kunjungan',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Portal beranda</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Field
                                label="Teks ticker pengumuman"
                                id="announcement_ticker"
                                error={form.errors.announcement_ticker}
                            >
                                <textarea
                                    id="announcement_ticker"
                                    rows={3}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={form.data.announcement_ticker ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'announcement_ticker',
                                            event.target.value || null,
                                        )
                                    }
                                    placeholder="Selamat datang… Hindari praktik percaloan…"
                                />
                            </Field>
                            <Field
                                label="URL e-Court"
                                id="ecourt_url"
                                error={form.errors.ecourt_url}
                            >
                                <Input
                                    id="ecourt_url"
                                    type="url"
                                    value={form.data.ecourt_url ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'ecourt_url',
                                            event.target.value || null,
                                        )
                                    }
                                    placeholder="https://ecourt.mahkamahagung.go.id"
                                />
                            </Field>
                            <Field
                                label="Pita layanan berjalan (satu layanan per baris)"
                                id="marquee_items"
                                error={form.errors.marquee_items}
                            >
                                <textarea
                                    id="marquee_items"
                                    rows={6}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={form.data.marquee_items.join('\n')}
                                    onChange={(event) =>
                                        form.setData(
                                            'marquee_items',
                                            event.target.value.split('\n'),
                                        )
                                    }
                                    placeholder={'Pendaftaran Perkara Online (E-Court)\nPos Bantuan Hukum (Posbakum)'}
                                />
                            </Field>
                            <Field
                                label="URL Direktori Putusan"
                                id="direktori_putusan_url"
                                error={form.errors.direktori_putusan_url}
                            >
                                <Input
                                    id="direktori_putusan_url"
                                    type="url"
                                    value={
                                        form.data.direktori_putusan_url ?? ''
                                    }
                                    onChange={(event) =>
                                        form.setData(
                                            'direktori_putusan_url',
                                            event.target.value || null,
                                        )
                                    }
                                    placeholder="https://putusan3.mahkamahagung.go.id/..."
                                />
                            </Field>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <Label>Jadwal pelayanan</Label>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            form.setData('service_hours', [
                                                ...form.data.service_hours,
                                                emptyServiceHour(),
                                            ])
                                        }
                                    >
                                        Tambah baris
                                    </Button>
                                </div>
                                {form.data.service_hours.map((row, index) => (
                                    <div
                                        key={`service-hour-${index}`}
                                        className="grid gap-3 rounded-lg border p-3 md:grid-cols-[1fr_1fr_1fr_auto]"
                                    >
                                        <Field
                                            label="Label"
                                            id={`service_hours_${index}_label`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[
                                                    `service_hours.${index}.label`
                                                ]
                                            }
                                        >
                                            <Input
                                                id={`service_hours_${index}_label`}
                                                value={row.label}
                                                onChange={(event) => {
                                                    const next = [
                                                        ...form.data
                                                            .service_hours,
                                                    ];
                                                    next[index] = {
                                                        ...next[index],
                                                        label: event.target
                                                            .value,
                                                    };
                                                    form.setData(
                                                        'service_hours',
                                                        next,
                                                    );
                                                }}
                                                placeholder="Senin – Kamis"
                                            />
                                        </Field>
                                        <Field
                                            label="Jam"
                                            id={`service_hours_${index}_hours`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[
                                                    `service_hours.${index}.hours`
                                                ]
                                            }
                                        >
                                            <Input
                                                id={`service_hours_${index}_hours`}
                                                value={row.hours}
                                                onChange={(event) => {
                                                    const next = [
                                                        ...form.data
                                                            .service_hours,
                                                    ];
                                                    next[index] = {
                                                        ...next[index],
                                                        hours: event.target
                                                            .value,
                                                    };
                                                    form.setData(
                                                        'service_hours',
                                                        next,
                                                    );
                                                }}
                                                placeholder="08.00 – 16.30 / Tutup"
                                            />
                                        </Field>
                                        <Field
                                            label="Catatan"
                                            id={`service_hours_${index}_note`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[`service_hours.${index}.note`]
                                            }
                                        >
                                            <Input
                                                id={`service_hours_${index}_note`}
                                                value={row.note ?? ''}
                                                onChange={(event) => {
                                                    const next = [
                                                        ...form.data
                                                            .service_hours,
                                                    ];
                                                    next[index] = {
                                                        ...next[index],
                                                        note:
                                                            event.target
                                                                .value || null,
                                                    };
                                                    form.setData(
                                                        'service_hours',
                                                        next,
                                                    );
                                                }}
                                                placeholder="Istirahat 12.00–13.00"
                                            />
                                        </Field>
                                        <div className="flex items-end">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive"
                                                disabled={
                                                    form.data.service_hours
                                                        .length <= 1
                                                }
                                                onClick={() =>
                                                    form.setData(
                                                        'service_hours',
                                                        form.data.service_hours.filter(
                                                            (_, i) =>
                                                                i !== index,
                                                        ),
                                                    )
                                                }
                                            >
                                                Hapus
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                <InputError
                                    message={form.errors.service_hours}
                                />
                            </div>
                            <Field
                                label="Catatan jadwal (footer section)"
                                id="service_hours_note"
                                error={form.errors.service_hours_note}
                            >
                                <Input
                                    id="service_hours_note"
                                    value={form.data.service_hours_note ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'service_hours_note',
                                            event.target.value || null,
                                        )
                                    }
                                />
                            </Field>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Survei layanan</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-2">
                            <Field
                                label="SKM (0–4)"
                                id="survey_skm"
                                error={form.errors.survey_skm}
                            >
                                <Input
                                    id="survey_skm"
                                    type="number"
                                    min="0"
                                    max="4"
                                    step="0.01"
                                    value={form.data.survey_skm}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_skm',
                                            nonNegativeNumber(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="SPAK (0–100)"
                                id="survey_spak"
                                error={form.errors.survey_spak}
                            >
                                <Input
                                    id="survey_spak"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={form.data.survey_spak}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_spak',
                                            nonNegativeNumber(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="SPKP (0–100)"
                                id="survey_spkp"
                                error={form.errors.survey_spkp}
                            >
                                <Input
                                    id="survey_spkp"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={form.data.survey_spkp}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_spkp',
                                            nonNegativeNumber(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Jumlah responden"
                                id="survey_respondents"
                                error={form.errors.survey_respondents}
                            >
                                <Input
                                    id="survey_respondents"
                                    type="number"
                                    min="0"
                                    value={form.data.survey_respondents}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_respondents',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Periode survei"
                                id="survey_period"
                                error={form.errors.survey_period}
                            >
                                <Input
                                    id="survey_period"
                                    value={form.data.survey_period ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_period',
                                            event.target.value || null,
                                        )
                                    }
                                    placeholder="Triwulan II Tahun 2026"
                                />
                            </Field>
                            <Field
                                label="URL isi survei"
                                id="survey_url"
                                error={form.errors.survey_url}
                            >
                                <Input
                                    id="survey_url"
                                    type="url"
                                    value={form.data.survey_url ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'survey_url',
                                            event.target.value || null,
                                        )
                                    }
                                    placeholder="https://survei.badilag.net/..."
                                />
                            </Field>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>
                                Judul & subjudul section beranda
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <p className="text-sm text-muted-foreground">
                                Ubah label kecil (eyebrow), judul, dan
                                subjudul tiap bagian beranda. Kosongkan
                                kolom untuk memakai teks bawaan.
                            </p>
                            {form.data.homepage_section_texts.map(
                                (row, index) => (
                                    <div
                                        key={row.key}
                                        className="space-y-3 rounded-lg border p-4"
                                    >
                                        <p className="text-sm font-semibold">
                                            {SECTION_TEXT_LABELS[row.key] ??
                                                row.key}
                                        </p>
                                        <div className="grid gap-3 md:grid-cols-3">
                                            <Field
                                                label="Label kecil (eyebrow)"
                                                id={`section_text_${row.key}_eyebrow`}
                                                error={
                                                    (
                                                        form.errors as Record<
                                                            string,
                                                            string
                                                        >
                                                    )[
                                                        `homepage_section_texts.${index}.eyebrow`
                                                    ]
                                                }
                                            >
                                                <Input
                                                    id={`section_text_${row.key}_eyebrow`}
                                                    data-testid={`section-text-${row.key}-eyebrow`}
                                                    value={row.eyebrow ?? ''}
                                                    onChange={(event) =>
                                                        form.setData(
                                                            'homepage_section_texts',
                                                            form.data.homepage_section_texts.map(
                                                                (
                                                                    item,
                                                                    itemIndex,
                                                                ) =>
                                                                    itemIndex ===
                                                                    index
                                                                        ? {
                                                                              ...item,
                                                                              eyebrow:
                                                                                  event
                                                                                      .target
                                                                                      .value,
                                                                          }
                                                                        : item,
                                                            ),
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Judul"
                                                id={`section_text_${row.key}_title`}
                                                error={
                                                    (
                                                        form.errors as Record<
                                                            string,
                                                            string
                                                        >
                                                    )[
                                                        `homepage_section_texts.${index}.title`
                                                    ]
                                                }
                                            >
                                                <Input
                                                    id={`section_text_${row.key}_title`}
                                                    data-testid={`section-text-${row.key}-title`}
                                                    value={row.title ?? ''}
                                                    onChange={(event) =>
                                                        form.setData(
                                                            'homepage_section_texts',
                                                            form.data.homepage_section_texts.map(
                                                                (
                                                                    item,
                                                                    itemIndex,
                                                                ) =>
                                                                    itemIndex ===
                                                                    index
                                                                        ? {
                                                                              ...item,
                                                                              title: event
                                                                                  .target
                                                                                  .value,
                                                                          }
                                                                        : item,
                                                            ),
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Subjudul"
                                                id={`section_text_${row.key}_subtitle`}
                                                error={
                                                    (
                                                        form.errors as Record<
                                                            string,
                                                            string
                                                        >
                                                    )[
                                                        `homepage_section_texts.${index}.subtitle`
                                                    ]
                                                }
                                            >
                                                <Input
                                                    id={`section_text_${row.key}_subtitle`}
                                                    data-testid={`section-text-${row.key}-subtitle`}
                                                    value={row.subtitle ?? ''}
                                                    onChange={(event) =>
                                                        form.setData(
                                                            'homepage_section_texts',
                                                            form.data.homepage_section_texts.map(
                                                                (
                                                                    item,
                                                                    itemIndex,
                                                                ) =>
                                                                    itemIndex ===
                                                                    index
                                                                        ? {
                                                                              ...item,
                                                                              subtitle:
                                                                                  event
                                                                                      .target
                                                                                      .value,
                                                                          }
                                                                        : item,
                                                            ),
                                                        )
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </div>
                                ),
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Kontak &amp; Sosial</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Field
                                label="Alamat"
                                id="address"
                                error={form.errors.address}
                            >
                                <textarea
                                    id="address"
                                    rows={3}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={form.data.address ?? ''}
                                    onChange={(event) =>
                                        form.setData(
                                            'address',
                                            event.target.value || null,
                                        )
                                    }
                                />
                            </Field>
                            <div className="grid gap-4 md:grid-cols-2">
                                <Field
                                    label="Telepon"
                                    id="phone"
                                    error={form.errors.phone}
                                >
                                    <Input
                                        id="phone"
                                        value={form.data.phone}
                                        onChange={(event) =>
                                            form.setData(
                                                'phone',
                                                event.target.value,
                                            )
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
                                    value={
                                        form.data.contact_notification_email ??
                                        ''
                                    }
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
                                            (
                                                form.errors as Record<
                                                    string,
                                                    string
                                                >
                                            )[`social_links.${platform}`]
                                        }
                                    >
                                        <Input
                                            id={`social-${platform}`}
                                            type="url"
                                            value={
                                                form.data.social_links[
                                                    platform
                                                ] ?? ''
                                            }
                                            onChange={(event) =>
                                                form.setData('social_links', {
                                                    ...form.data.social_links,
                                                    [platform]:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                    </Field>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Footer</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <LanguageTabs
                                languages={languages}
                                values={form.data.footer_text}
                                errors={footerErrors}
                                onChange={(languageId, value) =>
                                    form.setData('footer_text', {
                                        ...form.data.footer_text,
                                        [languageId]: value,
                                    })
                                }
                                idPrefix="footer"
                                renderPanel={(language) => (
                                    <div className="space-y-1">
                                        <Label
                                            htmlFor={`footer-${language.id}`}
                                        >
                                            Teks footer ({language.code})
                                        </Label>
                                        <textarea
                                            id={`footer-${language.id}`}
                                            rows={4}
                                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            value={
                                                form.data.footer_text[
                                                    language.id
                                                ] ?? ''
                                            }
                                            onChange={(event) =>
                                                form.setData('footer_text', {
                                                    ...form.data.footer_text,
                                                    [language.id]:
                                                        event.target.value,
                                                })
                                            }
                                        />
                                        <InputError
                                            message={footerErrors[language.id]}
                                        />
                                    </div>
                                )}
                            />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>WhatsApp</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Field
                                label="Nomor WhatsApp"
                                id="whatsapp_number"
                                error={form.errors.whatsapp_number}
                            >
                                <Input
                                    id="whatsapp_number"
                                    value={form.data.whatsapp_number}
                                    onChange={(event) =>
                                        form.setData(
                                            'whatsapp_number',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="628123456789"
                                />
                            </Field>
                            <Field
                                label="Pesan default"
                                id="whatsapp_default_message"
                                error={form.errors.whatsapp_default_message}
                            >
                                <textarea
                                    id="whatsapp_default_message"
                                    rows={3}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={form.data.whatsapp_default_message}
                                    onChange={(event) =>
                                        form.setData(
                                            'whatsapp_default_message',
                                            event.target.value,
                                        )
                                    }
                                />
                            </Field>
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="whatsapp_enabled"
                                    checked={form.data.whatsapp_enabled}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'whatsapp_enabled',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label htmlFor="whatsapp_enabled">
                                    Aktifkan tombol WhatsApp
                                </Label>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Retensi data pribadi</CardTitle>
                            <p className="text-sm text-muted-foreground">
                                Data pengunjung yang melewati masa retensi
                                dihapus otomatis setiap malam. Isi 0 untuk
                                menyimpan selamanya.
                            </p>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-2">
                            <Field
                                label="Pesan kontak (bulan)"
                                id="retention_contact_months"
                                error={form.errors.retention_contact_months}
                            >
                                <Input
                                    id="retention_contact_months"
                                    data-testid="retention-contact-months"
                                    type="number"
                                    min="0"
                                    max="120"
                                    value={form.data.retention_contact_months}
                                    onChange={(event) =>
                                        form.setData(
                                            'retention_contact_months',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                            <Field
                                label="Penilaian website (bulan)"
                                id="retention_rating_months"
                                error={form.errors.retention_rating_months}
                            >
                                <Input
                                    id="retention_rating_months"
                                    data-testid="retention-rating-months"
                                    type="number"
                                    min="0"
                                    max="120"
                                    value={form.data.retention_rating_months}
                                    onChange={(event) =>
                                        form.setData(
                                            'retention_rating_months',
                                            nonNegativeInteger(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                            </Field>
                        </CardContent>
                    </Card>

                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? 'Menyimpan…' : 'Simpan pengaturan'}
                    </Button>
                </form>
            </div>
        </>
    );
}

function Field({
    children,
    label,
    id,
    error,
}: {
    children: ReactNode;
    label: string;
    id: string;
    error?: string;
}) {
    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{label}</Label>
            {children}
            <InputError message={error} />
        </div>
    );
}

SiteSettingsIndex.layout = {
    breadcrumbs: [
        { title: 'Admin', href: dashboard() },
        { title: 'Pengaturan Situs', href: '/admin/settings' },
    ],
};
