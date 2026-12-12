import { Check, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export type PageActionsProps = {
    title: string;
    className?: string;
};

/**
 * Tombol bagikan (Web Share API / salin tautan) dan cetak halaman layanan.
 */
export function PageActions({ title, className }: PageActionsProps) {
    const [copied, setCopied] = useState(false);

    async function share() {
        const url = window.location.href;

        if (navigator.share) {
            try {
                await navigator.share({ title, url });

                return;
            } catch {
                // Pengguna membatalkan berbagi — lanjut ke salin tautan.
            }
        }

        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
    }

    return (
        <div
            data-testid="page-actions"
            className={cn(
                'flex flex-wrap items-center gap-2 print:hidden',
                className,
            )}
        >
            <button
                type="button"
                onClick={share}
                data-testid="page-share"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--hairline)] px-4 text-xs font-semibold transition-colors hover:border-[var(--brand-forest)]/40 hover:bg-[var(--brand-forest)]/6"
            >
                {copied ? (
                    <Check
                        className="size-3.5 text-[var(--brand-forest)]"
                        aria-hidden
                    />
                ) : (
                    <Share2 className="size-3.5" aria-hidden />
                )}
                {copied ? 'Tautan disalin' : 'Bagikan'}
            </button>
            <button
                type="button"
                onClick={() => window.print()}
                data-testid="page-print"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--hairline)] px-4 text-xs font-semibold transition-colors hover:border-[var(--brand-forest)]/40 hover:bg-[var(--brand-forest)]/6"
            >
                <Printer className="size-3.5" aria-hidden />
                Cetak
            </button>
        </div>
    );
}
