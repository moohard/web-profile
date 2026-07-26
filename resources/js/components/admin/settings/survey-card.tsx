import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { nonNegativeInteger, nonNegativeNumber } from './helpers';
import type { SettingsFormApi } from './types';

/** Skor survei layanan (SKM/SPAK/SPKP) beserta periode dan tautan isian. */
export function SurveyCard({ form }: { form: SettingsFormApi }) {
    return (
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
                                nonNegativeNumber(event.target.value),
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
                                nonNegativeNumber(event.target.value),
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
                                nonNegativeNumber(event.target.value),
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
                                nonNegativeInteger(event.target.value),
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
    );
}
