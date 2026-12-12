import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

/** Status terjemahan — nilainya sama dengan enum backend (Draft/Published). */
export type PublishStatus = 'Draft' | 'Published';

/** Ringkasan satu bahasa untuk daftar cakupan simpan. */
export type TranslationSummary = {
    languageCode: string;
    languageName: string;
    status: PublishStatus;
    /** False bila judul kosong — terjemahan tak ikut tersimpan. */
    hasTitle: boolean;
};

type PublishBoxProps = {
    /** Prefix id elemen (mis. "post") agar unik antar form. */
    idPrefix: string;
    languageId: number;
    languageCode: string;
    languageName: string;
    status: PublishStatus;
    /** Ringkasan semua bahasa — tombol simpan mencakup semuanya. */
    translationsSummary: TranslationSummary[];
    /** Jadwal opsional — hanya form yang punya field ini (mis. artikel). */
    publishedAt?: string;
    onStatusChange: (status: PublishStatus) => void;
    onPublishedAtChange?: (value: string) => void;
    statusError?: string;
    publishedAtError?: string;
    processing: boolean;
    cancelHref: string;
    /** Slot tombol pratinjau (mis. dialog pratinjau artikel/halaman). */
    preview?: ReactNode;
};

/**
 * Kotak Terbitkan ala wp-admin: status dan jadwal tayang mengatur bahasa
 * aktif, tetapi tombol simpan menyimpan SELURUH bahasa yang judulnya
 * terisi. Ringkasan bahasa menampakkannya agar tak terkecoh. Murni lapisan
 * tampilan — nilai yang dikirim ke backend tidak berubah.
 */
export function PublishBox({
    idPrefix,
    languageId,
    languageCode,
    languageName,
    status,
    translationsSummary,
    publishedAt,
    onStatusChange,
    onPublishedAtChange,
    statusError,
    publishedAtError,
    processing,
    cancelHref,
    preview,
}: PublishBoxProps) {
    return (
        <Card data-testid="publish-box">
            <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>Terbitkan</CardTitle>
                <Badge
                    variant="secondary"
                    title={languageName}
                    data-testid={`publish-box-language-${languageCode}`}
                >
                    {languageCode.toUpperCase()}
                </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                    Status dan jadwal di bawah berlaku untuk bahasa{' '}
                    {languageName}. Pindah tab bahasa untuk mengatur bahasa
                    lain.
                </p>
                <div className="space-y-1">
                    <Label htmlFor={`${idPrefix}-publish-status-${languageId}`}>
                        Status
                    </Label>
                    <Select
                        value={status}
                        onValueChange={(value) =>
                            onStatusChange(
                                value === 'Published' ? 'Published' : 'Draft',
                            )
                        }
                    >
                        <SelectTrigger
                            id={`${idPrefix}-publish-status-${languageId}`}
                            className="w-full"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="Draft">Draft</SelectItem>
                            <SelectItem value="Published">Terbit</SelectItem>
                        </SelectContent>
                    </Select>
                    <InputError message={statusError} />
                </div>
                {onPublishedAtChange !== undefined && (
                    <div className="space-y-1">
                        <Label htmlFor={`${idPrefix}-publish-at-${languageId}`}>
                            Jadwal tayang (opsional)
                        </Label>
                        <Input
                            id={`${idPrefix}-publish-at-${languageId}`}
                            type="datetime-local"
                            value={publishedAt ?? ''}
                            onChange={(e) =>
                                onPublishedAtChange(e.target.value)
                            }
                        />
                        <InputError message={publishedAtError} />
                    </div>
                )}
                <div className="space-y-1">
                    <p className="text-xs font-medium">
                        Yang ikut tersimpan saat tombol ditekan:
                    </p>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                        {translationsSummary.map((item) => (
                            <li
                                key={item.languageCode}
                                className="flex items-center justify-between gap-2"
                            >
                                <span>{`${item.languageName} (${item.languageCode.toUpperCase()})`}</span>
                                {item.hasTitle ? (
                                    <Badge
                                        variant={
                                            item.status === 'Published'
                                                ? 'default'
                                                : 'secondary'
                                        }
                                    >
                                        {item.status === 'Published'
                                            ? 'Terbit'
                                            : 'Draft'}
                                    </Badge>
                                ) : (
                                    <span className="italic">
                                        tanpa judul — tidak tersimpan
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={processing}>
                        {processing ? 'Menyimpan…' : 'Simpan semua perubahan'}
                    </Button>
                    {preview}
                    <Button variant="outline" asChild>
                        <a href={cancelHref}>Batal</a>
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
