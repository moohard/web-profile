import { Download, FileText } from 'lucide-react';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type DocumentItem = {
    title: string;
    description?: string;
    url: string;
};

export type DocumentDownloadsProps = {
    documents?: DocumentItem[];
    className?: string;
};

/**
 * Daftar unduhan format dokumen (Phase B, ala Semarang).
 */
export function DocumentDownloads({
    documents = [],
    className,
}: DocumentDownloadsProps) {
    if (documents.length === 0) {
        return null;
    }

    return (
        <section
            className={cn('bg-muted/40 py-12 md:py-16', className)}
            aria-labelledby="documents-heading"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <SectionHeading
                        id="documents-heading"
                        title="Layanan Dokumen"
                        subtitle="Download format gugatan & permohonan untuk kelengkapan administrasi perkara."
                        className="mb-0 md:mb-0"
                        eyebrow="Administrasi"
                    />
                    <Badge variant="secondary" className="w-fit">
                        {documents.length} Format
                    </Badge>
                </div>

                <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {documents.map((doc) => (
                        <li key={doc.title}>
                            <a
                                href={doc.url}
                                target={
                                    doc.url.startsWith('http')
                                        ? '_blank'
                                        : undefined
                                }
                                rel={
                                    doc.url.startsWith('http')
                                        ? 'noopener noreferrer'
                                        : undefined
                                }
                                className="group flex min-h-14 items-start gap-3 rounded-xl border bg-card p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <FileText className="size-5" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-semibold text-foreground group-hover:text-primary">
                                        {doc.title}
                                    </span>
                                    {doc.description && (
                                        <span className="mt-0.5 block text-xs text-muted-foreground">
                                            {doc.description}
                                        </span>
                                    )}
                                </span>
                                <Download
                                    className="mt-1 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                                    aria-hidden
                                />
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
