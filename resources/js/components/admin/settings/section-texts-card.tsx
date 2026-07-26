import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SECTION_TEXT_LABELS } from './constants';
import { Field } from './field';
import type { SectionTextRow, SettingsFormApi } from './types';

/**
 * Override teks eyebrow/judul/subjudul tiap section beranda. Kolom kosong
 * berarti memakai teks bawaan pada komponen beranda.
 */
export function SectionTextsCard({ form }: { form: SettingsFormApi }) {
    /** Mengganti satu baris section pada indeks tertentu tanpa memutasi array asal. */
    function updateRow(index: number, patch: Partial<SectionTextRow>) {
        form.setData(
            'homepage_section_texts',
            form.data.homepage_section_texts.map((item, itemIndex) =>
                itemIndex === index ? { ...item, ...patch } : item,
            ),
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Judul &amp; subjudul section beranda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                <p className="text-sm text-muted-foreground">
                    Ubah label kecil (eyebrow), judul, dan subjudul tiap bagian
                    beranda. Kosongkan kolom untuk memakai teks bawaan.
                </p>
                {form.data.homepage_section_texts.map((row, index) => (
                    <div
                        key={row.key}
                        className="space-y-3 rounded-lg border p-4"
                    >
                        <p className="text-sm font-semibold">
                            {SECTION_TEXT_LABELS[row.key] ?? row.key}
                        </p>
                        <div className="grid gap-3 md:grid-cols-3">
                            <Field
                                label="Label kecil (eyebrow)"
                                id={`section_text_${row.key}_eyebrow`}
                                error={
                                    (form.errors as Record<string, string>)[
                                        `homepage_section_texts.${index}.eyebrow`
                                    ]
                                }
                            >
                                <Input
                                    id={`section_text_${row.key}_eyebrow`}
                                    data-testid={`section-text-${row.key}-eyebrow`}
                                    value={row.eyebrow ?? ''}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            eyebrow: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                            <Field
                                label="Judul"
                                id={`section_text_${row.key}_title`}
                                error={
                                    (form.errors as Record<string, string>)[
                                        `homepage_section_texts.${index}.title`
                                    ]
                                }
                            >
                                <Input
                                    id={`section_text_${row.key}_title`}
                                    data-testid={`section-text-${row.key}-title`}
                                    value={row.title ?? ''}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            title: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                            <Field
                                label="Subjudul"
                                id={`section_text_${row.key}_subtitle`}
                                error={
                                    (form.errors as Record<string, string>)[
                                        `homepage_section_texts.${index}.subtitle`
                                    ]
                                }
                            >
                                <Input
                                    id={`section_text_${row.key}_subtitle`}
                                    data-testid={`section-text-${row.key}-subtitle`}
                                    value={row.subtitle ?? ''}
                                    onChange={(event) =>
                                        updateRow(index, {
                                            subtitle: event.target.value,
                                        })
                                    }
                                />
                            </Field>
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}
