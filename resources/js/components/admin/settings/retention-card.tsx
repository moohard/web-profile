import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { nonNegativeInteger } from './helpers';
import type { SettingsFormApi } from './types';

/** Masa retensi data pribadi pengunjung sebelum dihapus otomatis. */
export function RetentionCard({ form }: { form: SettingsFormApi }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Retensi data pribadi</CardTitle>
                <p className="text-sm text-muted-foreground">
                    Data pengunjung yang melewati masa retensi dihapus otomatis
                    setiap malam. Isi 0 untuk menyimpan selamanya.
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
                                nonNegativeInteger(event.target.value),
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
                                nonNegativeInteger(event.target.value),
                            )
                        }
                    />
                </Field>
            </CardContent>
        </Card>
    );
}
