import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { nonNegativeInteger } from './helpers';
import type { SettingsFormApi } from './types';

/** Empat angka statistik yang tampil pada beranda. */
export function StatsCard({ form }: { form: SettingsFormApi }) {
    return (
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
                                nonNegativeInteger(event.target.value),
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
                                nonNegativeInteger(event.target.value),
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
                                nonNegativeInteger(event.target.value),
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
                                nonNegativeInteger(event.target.value),
                            )
                        }
                    />
                </Field>
            </CardContent>
        </Card>
    );
}
