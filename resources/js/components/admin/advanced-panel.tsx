import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

type AdvancedPanelProps = {
    /** Kode bahasa untuk testid unik (mis. "id"). */
    languageCode: string;
    /** Buka otomatis saat true — dipakai agar error validasi tak tersembunyi. */
    hasError: boolean;
    children: ReactNode;
};

/**
 * Panel Lanjutan: pembungkus collapsible untuk field teknis (slug, meta SEO)
 * yang tertutup secara default agar admin awam tidak terbebani. Terbuka
 * otomatis bila ada error validasi di dalamnya.
 */
export function AdvancedPanel({
    languageCode,
    hasError,
    children,
}: AdvancedPanelProps) {
    const [manualOpen, setManualOpen] = useState(false);

    // Jangan sembunyikan error: panel selalu terbuka saat ada error validasi
    // di dalamnya, tanpa effect (state turunan dari props + pilihan pengguna).
    const open = manualOpen || hasError;

    return (
        <Collapsible
            open={open}
            onOpenChange={setManualOpen}
            data-testid={`advanced-panel-${languageCode}`}
        >
            <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-left text-sm font-medium">
                <span>
                    Pengaturan lanjutan
                    <span className="block text-xs font-normal text-muted-foreground">
                        Slug dan SEO — opsional, boleh dikosongkan.
                    </span>
                </span>
                <ChevronDown
                    className={cn(
                        'size-4 shrink-0 transition-transform',
                        open && 'rotate-180',
                    )}
                    aria-hidden="true"
                />
            </CollapsibleTrigger>
            <CollapsibleContent>
                <div data-testid="advanced-panel" className="space-y-3 pt-3">
                    {children}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}
