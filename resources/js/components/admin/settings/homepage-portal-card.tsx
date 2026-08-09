import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { localeScalarErrors } from './helpers';
import { ServiceHoursRepeater } from './service-hours-repeater';
import type { SettingsFormApi } from './types';

/** Ticker pengumuman, pita berjalan, jadwal pelayanan — per bahasa. */
export function HomepagePortalCard({
    form,
    languages,
}: {
    form: SettingsFormApi;
    languages: LanguageOption[];
}) {
    const formErrors = form.errors as Record<string, string | undefined>;
    const tickerErrors = localeScalarErrors(
        languages,
        formErrors,
        'announcement_ticker',
    );
    const noteErrors = localeScalarErrors(
        languages,
        formErrors,
        'service_hours_note',
    );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Portal beranda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                    label="URL Direktori Putusan"
                    id="direktori_putusan_url"
                    error={form.errors.direktori_putusan_url}
                >
                    <Input
                        id="direktori_putusan_url"
                        type="url"
                        value={form.data.direktori_putusan_url ?? ''}
                        onChange={(event) =>
                            form.setData(
                                'direktori_putusan_url',
                                event.target.value || null,
                            )
                        }
                        placeholder="https://putusan3.mahkamahagung.go.id/..."
                    />
                </Field>

                <LanguageTabs
                    languages={languages}
                    idPrefix="homepage-portal"
                    renderPanel={(language) => (
                        <div className="space-y-4">
                            <Field
                                label={`Teks ticker pengumuman (${language.code})`}
                                id={`announcement_ticker_${language.id}`}
                                error={tickerErrors[language.id]}
                            >
                                <textarea
                                    id={`announcement_ticker_${language.id}`}
                                    rows={3}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={
                                        form.data.announcement_ticker[
                                            language.id
                                        ] ?? ''
                                    }
                                    onChange={(event) =>
                                        form.setData('announcement_ticker', {
                                            ...form.data.announcement_ticker,
                                            [language.id]: event.target.value,
                                        })
                                    }
                                    placeholder="Selamat datang… Hindari praktik percaloan…"
                                />
                            </Field>
                            <Field
                                label={`Pita layanan berjalan (${language.code})`}
                                id={`marquee_items_${language.id}`}
                                error={
                                    (form.errors as Record<string, string>)[
                                        `marquee_items.${languages.findIndex((l) => l.id === language.id)}.items`
                                    ]
                                }
                            >
                                <textarea
                                    id={`marquee_items_${language.id}`}
                                    rows={6}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                    value={(
                                        form.data.marquee_items[language.id] ??
                                        []
                                    ).join('\n')}
                                    onChange={(event) =>
                                        form.setData('marquee_items', {
                                            ...form.data.marquee_items,
                                            [language.id]: event.target.value
                                                .split('\n')
                                                .map((line) => line.trim())
                                                .filter(Boolean),
                                        })
                                    }
                                    placeholder={
                                        'Pendaftaran Perkara Online (E-Court)\nPos Bantuan Hukum (Posbakum)'
                                    }
                                />
                            </Field>
                            <ServiceHoursRepeater
                                form={form}
                                languageId={language.id}
                                languageIndex={languages.findIndex(
                                    (entry) => entry.id === language.id,
                                )}
                            />
                            <Field
                                label={`Catatan jadwal (${language.code})`}
                                id={`service_hours_note_${language.id}`}
                                error={noteErrors[language.id]}
                            >
                                <Input
                                    id={`service_hours_note_${language.id}`}
                                    value={
                                        form.data.service_hours_note[
                                            language.id
                                        ] ?? ''
                                    }
                                    onChange={(event) =>
                                        form.setData('service_hours_note', {
                                            ...form.data.service_hours_note,
                                            [language.id]: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                        </div>
                    )}
                />
            </CardContent>
        </Card>
    );
}
