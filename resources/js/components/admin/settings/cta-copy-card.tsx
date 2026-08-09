import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from './field';
import { localeScalarErrors } from './helpers';
import type { SettingsFormApi } from './types';

/** Teks CTA Direktori Putusan dan pita footer — per bahasa. */
export function CtaCopyCard({
    form,
    languages,
}: {
    form: SettingsFormApi;
    languages: LanguageOption[];
}) {
    const formErrors = form.errors as Record<string, string | undefined>;

    const direktoriTitleErrors = localeScalarErrors(
        languages,
        formErrors,
        'direktori_putusan_title',
    );
    const direktoriDescriptionErrors = localeScalarErrors(
        languages,
        formErrors,
        'direktori_putusan_description',
    );
    const direktoriCtaErrors = localeScalarErrors(
        languages,
        formErrors,
        'direktori_putusan_cta',
    );
    const footerEyebrowErrors = localeScalarErrors(
        languages,
        formErrors,
        'footer_cta_eyebrow',
    );
    const footerTitleErrors = localeScalarErrors(
        languages,
        formErrors,
        'footer_cta_title',
    );
    const footerSubtitleErrors = localeScalarErrors(
        languages,
        formErrors,
        'footer_cta_subtitle',
    );
    const footerEcourtErrors = localeScalarErrors(
        languages,
        formErrors,
        'footer_cta_ecourt',
    );
    const footerComplaintErrors = localeScalarErrors(
        languages,
        formErrors,
        'footer_cta_complaint',
    );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Teks CTA beranda &amp; footer</CardTitle>
            </CardHeader>
            <CardContent>
                <LanguageTabs
                    languages={languages}
                    idPrefix="cta-copy"
                    renderPanel={(language) => (
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <p className="text-sm font-semibold">
                                    Pita Direktori Putusan
                                </p>
                                <Field
                                    label="Judul"
                                    id={`direktori_title_${language.id}`}
                                    error={direktoriTitleErrors[language.id]}
                                >
                                    <Input
                                        id={`direktori_title_${language.id}`}
                                        value={
                                            form.data.direktori_putusan_title[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'direktori_putusan_title',
                                                {
                                                    ...form.data
                                                        .direktori_putusan_title,
                                                    [language.id]:
                                                        event.target.value,
                                                },
                                            )
                                        }
                                    />
                                </Field>
                                <Field
                                    label="Deskripsi"
                                    id={`direktori_description_${language.id}`}
                                    error={
                                        direktoriDescriptionErrors[language.id]
                                    }
                                >
                                    <textarea
                                        id={`direktori_description_${language.id}`}
                                        rows={3}
                                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        value={
                                            form.data
                                                .direktori_putusan_description[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'direktori_putusan_description',
                                                {
                                                    ...form.data
                                                        .direktori_putusan_description,
                                                    [language.id]:
                                                        event.target.value,
                                                },
                                            )
                                        }
                                    />
                                </Field>
                                <Field
                                    label="Teks tombol"
                                    id={`direktori_cta_${language.id}`}
                                    error={direktoriCtaErrors[language.id]}
                                >
                                    <Input
                                        id={`direktori_cta_${language.id}`}
                                        value={
                                            form.data.direktori_putusan_cta[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'direktori_putusan_cta',
                                                {
                                                    ...form.data
                                                        .direktori_putusan_cta,
                                                    [language.id]:
                                                        event.target.value,
                                                },
                                            )
                                        }
                                    />
                                </Field>
                            </div>

                            <div className="space-y-3 border-t pt-6">
                                <p className="text-sm font-semibold">
                                    Pita CTA footer
                                </p>
                                <Field
                                    label="Eyebrow"
                                    id={`footer_cta_eyebrow_${language.id}`}
                                    error={footerEyebrowErrors[language.id]}
                                >
                                    <Input
                                        id={`footer_cta_eyebrow_${language.id}`}
                                        value={
                                            form.data.footer_cta_eyebrow[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData('footer_cta_eyebrow', {
                                                ...form.data.footer_cta_eyebrow,
                                                [language.id]:
                                                    event.target.value,
                                            })
                                        }
                                    />
                                </Field>
                                <Field
                                    label="Judul"
                                    id={`footer_cta_title_${language.id}`}
                                    error={footerTitleErrors[language.id]}
                                >
                                    <Input
                                        id={`footer_cta_title_${language.id}`}
                                        value={
                                            form.data.footer_cta_title[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData('footer_cta_title', {
                                                ...form.data.footer_cta_title,
                                                [language.id]:
                                                    event.target.value,
                                            })
                                        }
                                    />
                                </Field>
                                <Field
                                    label="Subjudul"
                                    id={`footer_cta_subtitle_${language.id}`}
                                    error={footerSubtitleErrors[language.id]}
                                >
                                    <textarea
                                        id={`footer_cta_subtitle_${language.id}`}
                                        rows={2}
                                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        value={
                                            form.data.footer_cta_subtitle[
                                                language.id
                                            ] ?? ''
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'footer_cta_subtitle',
                                                {
                                                    ...form.data
                                                        .footer_cta_subtitle,
                                                    [language.id]:
                                                        event.target.value,
                                                },
                                            )
                                        }
                                    />
                                </Field>
                                <div className="grid gap-3 md:grid-cols-2">
                                    <Field
                                        label="Tombol E-Court"
                                        id={`footer_cta_ecourt_${language.id}`}
                                        error={
                                            footerEcourtErrors[language.id]
                                        }
                                    >
                                        <Input
                                            id={`footer_cta_ecourt_${language.id}`}
                                            value={
                                                form.data.footer_cta_ecourt[
                                                    language.id
                                                ] ?? ''
                                            }
                                            onChange={(event) =>
                                                form.setData(
                                                    'footer_cta_ecourt',
                                                    {
                                                        ...form.data
                                                            .footer_cta_ecourt,
                                                        [language.id]:
                                                            event.target.value,
                                                    },
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field
                                        label="Tombol pengaduan"
                                        id={`footer_cta_complaint_${language.id}`}
                                        error={
                                            footerComplaintErrors[language.id]
                                        }
                                    >
                                        <Input
                                            id={`footer_cta_complaint_${language.id}`}
                                            value={
                                                form.data.footer_cta_complaint[
                                                    language.id
                                                ] ?? ''
                                            }
                                            onChange={(event) =>
                                                form.setData(
                                                    'footer_cta_complaint',
                                                    {
                                                        ...form.data
                                                            .footer_cta_complaint,
                                                        [language.id]:
                                                            event.target.value,
                                                    },
                                                )
                                            }
                                        />
                                    </Field>
                                </div>
                            </div>
                        </div>
                    )}
                />
            </CardContent>
        </Card>
    );
}
