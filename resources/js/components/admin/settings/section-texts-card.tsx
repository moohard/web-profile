import { useState } from 'react';
import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SECTION_TEXT_LABELS } from './constants';
import { Field } from './field';
import { patchSectionTextRow } from './helpers';
import type { SettingsFormApi } from './types';

/**
 * Override teks eyebrow/judul/subjudul tiap section beranda per bahasa.
 * Kolom kosong berarti memakai teks bawaan pada komponen beranda.
 */
export function SectionTextsCard({
    form,
    languages,
}: {
    form: SettingsFormApi;
    languages: LanguageOption[];
}) {
    const [activeLanguageId, setActiveLanguageId] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const activeLanguageIndex = languages.findIndex(
        (language) => language.id === activeLanguageId,
    );
    const rows = form.data.homepage_section_texts[activeLanguageId] ?? [];

    function updateRow(
        index: number,
        patch: Parameters<typeof patchSectionTextRow>[2],
    ) {
        form.setData('homepage_section_texts', {
            ...form.data.homepage_section_texts,
            [activeLanguageId]: patchSectionTextRow(rows, index, patch),
        });
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Judul &amp; subjudul section beranda</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                <p className="text-sm text-muted-foreground">
                    Ubah label kecil (eyebrow), judul, dan subjudul tiap bagian
                    beranda per bahasa. Kosongkan kolom untuk memakai teks
                    bawaan.
                </p>
                <LanguageTabs
                    languages={languages}
                    idPrefix="section-texts"
                    active={activeLanguageId}
                    onActiveChange={setActiveLanguageId}
                    renderPanel={() => (
                        <div className="space-y-6">
                            {rows.map((row, index) => (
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
                                            id={`section_text_${row.key}_eyebrow_${activeLanguageId}`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[
                                                    `homepage_section_texts.${activeLanguageIndex}.rows.${index}.eyebrow`
                                                ]
                                            }
                                        >
                                            <Input
                                                id={`section_text_${row.key}_eyebrow_${activeLanguageId}`}
                                                data-testid={`section-text-${row.key}-eyebrow`}
                                                value={row.eyebrow ?? ''}
                                                onChange={(event) =>
                                                    updateRow(index, {
                                                        eyebrow:
                                                            event.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                        <Field
                                            label="Judul"
                                            id={`section_text_${row.key}_title_${activeLanguageId}`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[
                                                    `homepage_section_texts.${activeLanguageIndex}.rows.${index}.title`
                                                ]
                                            }
                                        >
                                            <Input
                                                id={`section_text_${row.key}_title_${activeLanguageId}`}
                                                data-testid={`section-text-${row.key}-title`}
                                                value={row.title ?? ''}
                                                onChange={(event) =>
                                                    updateRow(index, {
                                                        title: event.target
                                                            .value,
                                                    })
                                                }
                                            />
                                        </Field>
                                        <Field
                                            label="Subjudul"
                                            id={`section_text_${row.key}_subtitle_${activeLanguageId}`}
                                            error={
                                                (
                                                    form.errors as Record<
                                                        string,
                                                        string
                                                    >
                                                )[
                                                    `homepage_section_texts.${activeLanguageIndex}.rows.${index}.subtitle`
                                                ]
                                            }
                                        >
                                            <Input
                                                id={`section_text_${row.key}_subtitle_${activeLanguageId}`}
                                                data-testid={`section-text-${row.key}-subtitle`}
                                                value={row.subtitle ?? ''}
                                                onChange={(event) =>
                                                    updateRow(index, {
                                                        subtitle:
                                                            event.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                />
            </CardContent>
        </Card>
    );
}
