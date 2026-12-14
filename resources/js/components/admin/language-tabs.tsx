import type { KeyboardEvent, ReactNode } from 'react';
import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { FlagIcon } from '@/components/ui/flag-icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resolveRovingIndex } from '@/lib/keyboard-nav';
import { cn } from '@/lib/utils';

export type LanguageOption = {
    id: number;
    code: string;
    name: string;
};

type LanguageTabsProps = {
    languages: LanguageOption[];
    values?: Record<number, string>;
    errors?: Record<number, string | undefined>;
    onChange?: (languageId: number, value: string) => void;
    idPrefix: string;
    /** Nilai deskripsi opsional per bahasa (mis. untuk Jenis Konten). */
    descriptionValues?: Record<number, string>;
    descriptionErrors?: Record<number, string | undefined>;
    onDescriptionChange?: (languageId: number, value: string) => void;
    /**
     * Render-prop opsional untuk konten panel kustom per bahasa (mis. editor
     * Post dengan banyak field: judul, slug, body, status, SEO). Bila
     * disediakan, menggantikan seluruhnya konten bawaan (nama/deskripsi) —
     * hanya chrome tab (tombol + state aktif) yang tetap dipakai bersama.
     */
    renderPanel?: (lang: LanguageOption) => ReactNode;
    /**
     * Tab bahasa aktif (dikontrol dari parent) — dipakai saat panel lain di
     * luar komponen ini (mis. kolom pengaturan editor Halaman) perlu
     * mengikuti bahasa yang sama. Bila tidak disediakan, state aktif
     * dikelola secara lokal seperti biasa.
     */
    active?: number;
    onActiveChange?: (languageId: number) => void;
};

/**
 * Tab per bahasa untuk input nama (+ deskripsi opsional) terjemahan
 * (Category/Tag/ContentType), atau — via `renderPanel` — konten kustom
 * apa pun per bahasa (mis. editor Post/Page). Mendukung navigasi keyboard
 * WAI-ARIA Tabs (ArrowLeft/ArrowRight/Home/End + roving tabIndex) dan
 * penanda error per bahasa.
 */
export default function LanguageTabs({
    languages,
    values,
    errors,
    onChange,
    idPrefix,
    descriptionValues,
    descriptionErrors,
    onDescriptionChange,
    renderPanel,
    active: activeProp,
    onActiveChange,
}: LanguageTabsProps) {
    const withDescription = onDescriptionChange !== undefined;
    const [internalActive, setInternalActive] = useState<number>(
        languages[0]?.id ?? 0,
    );
    const tabRefs = useRef<Record<number, HTMLButtonElement | null>>({});
    const active = activeProp ?? internalActive;
    const setActive = onActiveChange ?? setInternalActive;

    if (languages.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Tidak ada bahasa aktif.
            </p>
        );
    }

    function handleTabKeyDown(
        event: KeyboardEvent<HTMLButtonElement>,
        index: number,
    ): void {
        const nextIndex = resolveRovingIndex(
            index,
            languages.length,
            event.key,
        );

        if (nextIndex === null) {
            return;
        }

        event.preventDefault();
        const nextLang = languages[nextIndex];

        if (!nextLang) {
            return;
        }

        setActive(nextLang.id);
        tabRefs.current[nextLang.id]?.focus();
    }

    return (
        <div className="space-y-2">
            <div
                className="flex flex-wrap gap-1 border-b"
                role="tablist"
                aria-label="Bahasa"
            >
                {languages.map((lang, index) => {
                    const isActive = active === lang.id;
                    const hasError = Boolean(
                        errors?.[lang.id] || descriptionErrors?.[lang.id],
                    );

                    return (
                        <button
                            key={lang.id}
                            ref={(element) => {
                                tabRefs.current[lang.id] = element;
                            }}
                            id={`${idPrefix}-language-tab-btn-${lang.id}`}
                            type="button"
                            role="tab"
                            tabIndex={isActive ? 0 : -1}
                            aria-selected={isActive}
                            aria-controls={`${idPrefix}-language-panel-${lang.id}`}
                            aria-label={
                                hasError
                                    ? `${lang.name} (${lang.code.toUpperCase()}) — ada isian yang perlu diperbaiki`
                                    : `${lang.name} (${lang.code.toUpperCase()})`
                            }
                            data-has-error={hasError ? 'true' : undefined}
                            onClick={() => setActive(lang.id)}
                            onKeyDown={(event) =>
                                handleTabKeyDown(event, index)
                            }
                            data-testid={`${idPrefix}-language-tab-${lang.code}`}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-t-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                isActive
                                    ? 'border-b-2 border-primary text-primary'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <FlagIcon
                                code={lang.code}
                                className="inline-block size-4 align-middle"
                            />
                            <span>{lang.code.toUpperCase()}</span>
                            {hasError && (
                                <span
                                    aria-hidden="true"
                                    data-testid={`${idPrefix}-language-error-${lang.code}`}
                                    className="inline-block size-2 rounded-full bg-destructive"
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            {languages.map((lang) => (
                <div
                    key={lang.id}
                    id={`${idPrefix}-language-panel-${lang.id}`}
                    role="tabpanel"
                    aria-labelledby={`${idPrefix}-language-tab-btn-${lang.id}`}
                    aria-label={`${lang.name} (${lang.code.toUpperCase()})`}
                    hidden={active !== lang.id}
                    data-testid={`${idPrefix}-language-panel-${lang.code}`}
                    className="space-y-1"
                >
                    {renderPanel ? (
                        renderPanel(lang)
                    ) : (
                        <>
                            <Label htmlFor={`${idPrefix}-name-${lang.id}`}>
                                Nama ({lang.code})
                            </Label>
                            <Input
                                id={`${idPrefix}-name-${lang.id}`}
                                value={values?.[lang.id] ?? ''}
                                onChange={(e) =>
                                    onChange?.(lang.id, e.target.value)
                                }
                                placeholder={`Nama dalam ${lang.name}`}
                                data-testid={`${idPrefix}-name-${lang.code}`}
                            />
                            <InputError message={errors?.[lang.id]} />

                            {withDescription && (
                                <>
                                    <Label
                                        htmlFor={`${idPrefix}-description-${lang.id}`}
                                    >
                                        Deskripsi ({lang.code})
                                    </Label>
                                    <textarea
                                        id={`${idPrefix}-description-${lang.id}`}
                                        value={
                                            descriptionValues?.[lang.id] ?? ''
                                        }
                                        onChange={(e) =>
                                            onDescriptionChange?.(
                                                lang.id,
                                                e.target.value,
                                            )
                                        }
                                        rows={3}
                                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        placeholder={`Deskripsi dalam ${lang.name}`}
                                        data-testid={`${idPrefix}-description-${lang.code}`}
                                    />
                                    <InputError
                                        message={descriptionErrors?.[lang.id]}
                                    />
                                </>
                            )}
                        </>
                    )}
                </div>
            ))}
        </div>
    );
}
