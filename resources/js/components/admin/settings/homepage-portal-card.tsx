import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { ServiceHoursRepeater } from './service-hours-repeater';
import type { SettingsFormApi } from './types';

/** Ticker pengumuman, tautan layanan, pita berjalan, dan jadwal pelayanan. */
export function HomepagePortalCard({ form }: { form: SettingsFormApi }) {
    return (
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
                        placeholder={
                            'Pendaftaran Perkara Online (E-Court)\nPos Bantuan Hukum (Posbakum)'
                        }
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
                <ServiceHoursRepeater form={form} />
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
    );
}
