import { Link } from '@inertiajs/react';
import { FlagIcon } from '@/components/ui/flag-icon';

/**
 * Pengalih locale publik. Tampil sebagai kode pendek uppercase + bendera SVG
 * (mis. [🇮🇩 ID] [🇬🇧 EN]) agar ringkas di header; label panjang (mis. "Bahasa
 * Indonesia") dipakai sebagai aria-label/title untuk aksesibilitas.
 */
export function LocaleSwitcher({
    localeLinks,
}: {
    localeLinks: {
        code: string;
        name: string;
        url: string | null;
        isCurrent: boolean;
        isAvailable: boolean;
    }[];
}) {
    return (
        <nav aria-label="Bahasa" className="flex items-center gap-1 text-sm">
            {localeLinks.map((localeLink, index) => {
                const divider = index > 0 && (
                    <span aria-hidden className="text-muted-foreground/40">
                        |
                    </span>
                );

                const content = (
                    <>
                        <FlagIcon
                            code={localeLink.code}
                            className="mr-1 inline-block size-3.5 align-middle"
                        />
                        <span className="align-middle">
                            {localeLink.code.toUpperCase()}
                        </span>
                    </>
                );

                return (
                    <span
                        key={localeLink.code}
                        className="inline-flex items-center"
                    >
                        {divider}
                        {localeLink.isAvailable && localeLink.url ? (
                            <Link
                                href={localeLink.url}
                                aria-current={
                                    localeLink.isCurrent ? 'true' : undefined
                                }
                                aria-label={localeLink.name}
                                title={localeLink.name}
                                className={`inline-flex min-h-9 items-center rounded px-1.5 py-1 font-medium transition-colors ${
                                    localeLink.isCurrent
                                        ? 'font-bold text-primary'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                {content}
                            </Link>
                        ) : (
                            <span
                                aria-disabled="true"
                                aria-label={localeLink.name}
                                title={`${localeLink.name} — terjemahan belum tersedia`}
                                className="inline-flex cursor-not-allowed items-center px-1.5 py-1 opacity-40"
                            >
                                {content}
                            </span>
                        )}
                    </span>
                );
            })}
        </nav>
    );
}
