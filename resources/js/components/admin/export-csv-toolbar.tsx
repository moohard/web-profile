import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

function currentMonth(): string {
    return new Date().toISOString().slice(0, 7);
}

/** Toolbar unduh CSV per bulan (Excel-friendly) untuk laporan pimpinan. */
export function ExportCsvToolbar({
    exportUrl,
    testIdPrefix,
}: {
    exportUrl: string;
    testIdPrefix: string;
}) {
    const [month, setMonth] = useState(currentMonth());

    const href = month
        ? `${exportUrl}?month=${encodeURIComponent(month)}`
        : exportUrl;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                aria-label="Pilih bulan laporan"
                data-testid={`${testIdPrefix}-export-month`}
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
            <Button asChild variant="outline" size="sm">
                <a href={href} data-testid={`${testIdPrefix}-export-button`}>
                    <Download className="size-4" />
                    Unduh CSV
                </a>
            </Button>
        </div>
    );
}

export default ExportCsvToolbar;
