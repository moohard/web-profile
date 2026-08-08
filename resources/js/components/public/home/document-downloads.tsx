import { Download, FileText } from 'lucide-react';
import { Section } from '@/components/public/home/section';
import { SectionHeading } from '@/components/public/home/section-heading';
import { Reveal } from '@/components/public/reveal';

export type DocumentItem = {
    title: string;
    description?: string;
    url: string;
};

export type DocumentDownloadsProps = {
    documents?: DocumentItem[];
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    className?: string;
};

/**
 * Unduhan format gugatan/permohonan dalam daftar dua kolom bergaris rambut.
 */
export function DocumentDownloads({
    documents = [],
    eyebrow = 'Administrasi',
    title = 'Unduh format berkas permohonan',
    subtitle = 'Siapkan berkas sebelum datang ke pengadilan. Semua format tersedia gratis.',
    className,
}: DocumentDownloadsProps) {
    if (documents.length === 0) {
        return null;
    }

    return (
        <Section
            tone="paper"
            space="md"
            labelledBy="documents-heading"
            className={className}
            motif
        >
            <div className="grid gap-8 md:grid-cols-[0.85fr_1.15fr] md:gap-10 lg:gap-16">
                <div className="lg:sticky lg:top-28 lg:self-start">
                    <SectionHeading
                        id="documents-heading"
                        title={title}
                        subtitle={subtitle}
                        eyebrow={eyebrow}
                        className="mb-6"
                    />
                    <p className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-card px-4 py-2 text-xs font-semibold text-muted-foreground">
                        <FileText className="size-3.5" aria-hidden />
                        {documents.length} format tersedia
                    </p>
                </div>

                <ul className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
                    {documents.map((doc, index) => (
                        <li key={doc.title}>
                            <Reveal delay={Math.min(0.05 * index, 0.3)}>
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
                                    data-testid={`document-${index}`}
                                    className="group flex items-center gap-5 py-5 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <span className="font-display text-sm font-semibold text-[color-mix(in_oklab,var(--accent-gold)_75%,var(--foreground))] tabular-nums">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block font-display text-lg font-semibold text-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[var(--brand-forest)]">
                                            {doc.title}
                                        </span>
                                        {doc.description && (
                                            <span className="mt-1 block text-xs text-muted-foreground">
                                                {doc.description}
                                            </span>
                                        )}
                                    </span>
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] text-muted-foreground transition-all duration-300 group-hover:border-transparent group-hover:bg-[var(--brand-forest)] group-hover:text-white">
                                        <Download
                                            className="size-4"
                                            aria-hidden
                                        />
                                    </span>
                                </a>
                            </Reveal>
                        </li>
                    ))}
                </ul>
            </div>
        </Section>
    );
}
