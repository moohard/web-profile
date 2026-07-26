import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Field } from './field';
import type { SettingsFormApi } from './types';

/** Konfigurasi tombol WhatsApp mengambang di situs publik. */
export function WhatsappCard({ form }: { form: SettingsFormApi }) {
    return (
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
                            form.setData('whatsapp_number', event.target.value)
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
                            form.setData('whatsapp_enabled', checked === true)
                        }
                    />
                    <Label htmlFor="whatsapp_enabled">
                        Aktifkan tombol WhatsApp
                    </Label>
                </div>
            </CardContent>
        </Card>
    );
}
