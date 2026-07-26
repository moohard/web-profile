import LanguageTabs from '@/components/admin/language-tabs';
import type { LanguageOption } from '@/components/admin/language-tabs';
import InputError from '@/components/input-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import type { SettingsFormApi } from './types';

/**
 * Teks footer per bahasa. `footerErrors` sengaja dihitung di halaman induk
 * karena indeksnya terikat pada urutan array `languages` yang sama dengan
 * yang dipakai `form.transform` saat menyusun payload.
 */
export function FooterCard({
    form,
    languages,
    footerErrors,
}: {
    form: SettingsFormApi;
    languages: LanguageOption[];
    footerErrors: Record<number, string | undefined>;
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Footer</CardTitle>
            </CardHeader>
            <CardContent>
                <LanguageTabs
                    languages={languages}
                    values={form.data.footer_text}
                    errors={footerErrors}
                    onChange={(languageId, value) =>
                        form.setData('footer_text', {
                            ...form.data.footer_text,
                            [languageId]: value,
                        })
                    }
                    idPrefix="footer"
                    renderPanel={(language) => (
                        <div className="space-y-1">
                            <Label htmlFor={`footer-${language.id}`}>
                                Teks footer ({language.code})
                            </Label>
                            <textarea
                                id={`footer-${language.id}`}
                                rows={4}
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                value={form.data.footer_text[language.id] ?? ''}
                                onChange={(event) =>
                                    form.setData('footer_text', {
                                        ...form.data.footer_text,
                                        [language.id]: event.target.value,
                                    })
                                }
                            />
                            <InputError message={footerErrors[language.id]} />
                        </div>
                    )}
                />
            </CardContent>
        </Card>
    );
}
