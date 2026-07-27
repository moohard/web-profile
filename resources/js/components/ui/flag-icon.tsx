import { useId } from 'react';
import type { SVGAttributes } from 'react';

/**
 * Ikon bendera SVG untuk kode bahasa. Pakai SVG (bukan emoji regional-flag)
 * supaya tetap render di browser lama / Windows 7-8 yang tidak menggambar emoji
 * bendera. Code yang tidak dikenal jatuh ke `null` — pemanggil tetap menampilkan
 * teks kode, jadi tab tidak pernah kosong.
 *
 * Path bersumber dari spesifikasi bendera public-domain (Wikipedia Commons).
 */

const FLAGS: Record<string, (props: SVGAttributes<SVGElement>) => React.JSX.Element> = {
    id: IndonesiaFlag,
    en: UnitedKingdomFlag,
};

export function FlagIcon({
    code,
    ...props
}: { code: string } & SVGAttributes<SVGElement>) {
    const Flag = FLAGS[code.toLowerCase()];

    return Flag ? <Flag {...props} /> : null;
}

/** Bendera Indonesia: dua pita horizontal merah (atas) dan putih (bawah). */
function IndonesiaFlag(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 24 16"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Bendera Indonesia"
        >
            <rect width="24" height="16" fill="#ffffff" />
            <rect width="24" height="8" fill="#e70011" />
        </svg>
    );
}

/** Bendera Inggris (Union Jack) untuk kode `en`. */
function UnitedKingdomFlag(props: SVGAttributes<SVGElement>) {
    const uniqueId = useId().replace(/:/g, '');
    const outerClipId = `uk-clip-${uniqueId}`;
    const diagonalClipId = `uk-clip-t-${uniqueId}`;

    return (
        <svg
            {...props}
            viewBox="0 0 60 30"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Bendera Inggris"
        >
            <clipPath id={outerClipId}>
                <path d="M0,0 v30 h60 v-30 z" />
            </clipPath>
            <clipPath id={diagonalClipId}>
                <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
            </clipPath>
            <g clipPath={`url(#${outerClipId})`}>
                <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
                <path d="M0,0 L60,30 M60,0 L0,30" stroke="#ffffff" strokeWidth="6" />
                <path
                    d="M0,0 L60,30 M60,0 L0,30"
                    clipPath={`url(#${diagonalClipId})`}
                    stroke="#C8102E"
                    strokeWidth="4"
                />
                <path d="M30,0 v30 M0,15 h60" stroke="#ffffff" strokeWidth="10" />
                <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
            </g>
        </svg>
    );
}
