import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Field } from './field';
import { emptyServiceHour } from './helpers';
import type { ServiceHourRow, SettingsFormApi } from './types';

/**
 * Repeater jadwal pelayanan per bahasa. Baris terakhir tidak dapat dihapus
 * agar tabel jam pelayanan pada beranda tidak pernah kosong.
 */
export function ServiceHoursRepeater({
    form,
    languageId,
    languageIndex,
}: {
    form: SettingsFormApi;
    languageId: number;
    languageIndex: number;
}) {
    const rows = form.data.service_hours[languageId] ?? [emptyServiceHour()];

    function setRows(nextRows: ServiceHourRow[]) {
        form.setData('service_hours', {
            ...form.data.service_hours,
            [languageId]: nextRows,
        });
    }

    function updateRow(index: number, patch: Partial<ServiceHourRow>) {
        setRows(
            rows.map((row, rowIndex) =>
                rowIndex === index ? { ...row, ...patch } : row,
            ),
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <Label>Jadwal pelayanan</Label>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRows([...rows, emptyServiceHour()])}
                >
                    Tambah baris
                </Button>
            </div>
            {rows.map((row, index) => (
                <div
                    key={`service-hour-${languageId}-${index}`}
                    className="grid gap-3 rounded-lg border p-3 md:grid-cols-[1fr_1fr_1fr_auto_auto]"
                >
                    <Field
                        label="Label"
                        id={`service_hours_${languageId}_${index}_label`}
                        error={
                            (form.errors as Record<string, string>)[
                                `service_hours.${languageIndex}.rows.${index}.label`
                            ]
                        }
                    >
                        <Input
                            id={`service_hours_${languageId}_${index}_label`}
                            value={row.label}
                            onChange={(event) =>
                                updateRow(index, { label: event.target.value })
                            }
                            placeholder="Senin – Kamis"
                        />
                    </Field>
                    <Field
                        label="Jam"
                        id={`service_hours_${languageId}_${index}_hours`}
                        error={
                            (form.errors as Record<string, string>)[
                                `service_hours.${languageIndex}.rows.${index}.hours`
                            ]
                        }
                    >
                        <Input
                            id={`service_hours_${languageId}_${index}_hours`}
                            value={row.hours}
                            onChange={(event) =>
                                updateRow(index, { hours: event.target.value })
                            }
                            placeholder="08.00 – 16.30 / Tutup"
                        />
                    </Field>
                    <Field
                        label="Catatan"
                        id={`service_hours_${languageId}_${index}_note`}
                        error={
                            (form.errors as Record<string, string>)[
                                `service_hours.${languageIndex}.rows.${index}.note`
                            ]
                        }
                    >
                        <Input
                            id={`service_hours_${languageId}_${index}_note`}
                            value={row.note ?? ''}
                            onChange={(event) =>
                                updateRow(index, {
                                    note: event.target.value || null,
                                })
                            }
                            placeholder="Istirahat 12.00–13.00"
                        />
                    </Field>
                    <div className="flex items-end pb-1">
                        <div className="flex items-center gap-2">
                            <Checkbox
                                id={`service_hours_${languageId}_${index}_closed`}
                                checked={row.closed === true}
                                onCheckedChange={(checked) =>
                                    updateRow(index, {
                                        closed: checked === true,
                                    })
                                }
                            />
                            <Label
                                htmlFor={`service_hours_${languageId}_${index}_closed`}
                                className="text-xs"
                            >
                                Tutup
                            </Label>
                        </div>
                    </div>
                    <div className="flex items-end">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            disabled={rows.length <= 1}
                            onClick={() =>
                                setRows(rows.filter((_, i) => i !== index))
                            }
                        >
                            Hapus
                        </Button>
                    </div>
                </div>
            ))}
            <InputError message={form.errors.service_hours as string} />
        </div>
    );
}
