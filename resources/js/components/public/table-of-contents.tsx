import { List } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export type TableOfContentsProps = {
    /** id elemen yang memuat HTML konten. */
    containerId: string;
    className?: string;
};

type Heading = { id: string; text: string; level: number };

function slugify(text: string, index: number): string {
    const base = text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');

    if (base === '') {
        return `bagian-${index + 1}`;
    }

    return document.getElementById(base) ? `${base}-${index + 1}` : base;
}

/**
 * Daftar isi otomatis dari heading h2/h3 pada konten halaman, lengkap scroll-spy.
 */
export function TableOfContents({
    containerId,
    className,
}: TableOfContentsProps) {
    const [headings, setHeadings] = useState<Heading[]>([]);
    const [activeId, setActiveId] = useState<string | null>(null);

    useEffect(() => {
        const container = document.getElementById(containerId);

        if (!container) {
            return;
        }

        const found = Array.from(
            container.querySelectorAll<HTMLHeadingElement>('h2, h3'),
        ).map((element, index) => {
            const text = element.textContent?.trim() ?? '';

            if (!element.id) {
                element.id = slugify(text, index);
            }

            return {
                id: element.id,
                text,
                level: element.tagName === 'H3' ? 3 : 2,
            };
        });

        const frame = requestAnimationFrame(() => setHeadings(found));

        if (found.length === 0) {
            return () => cancelAnimationFrame(frame);
        }

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort(
                        (a, b) =>
                            a.boundingClientRect.top - b.boundingClientRect.top,
                    );

                if (visible[0]) {
                    setActiveId(visible[0].target.id);
                }
            },
            { rootMargin: '-140px 0px -65% 0px', threshold: 0 },
        );

        found.forEach((heading) => {
            const element = document.getElementById(heading.id);

            if (element) {
                observer.observe(element);
            }
        });

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [containerId]);

    if (headings.length < 2) {
        return null;
    }

    return (
        <nav
            aria-label="Daftar isi"
            data-testid="table-of-contents"
            className={cn(
                'rounded-[1.25rem] border border-[var(--hairline)] bg-card p-6 lg:sticky lg:top-44',
                className,
            )}
        >
            <p className="flex items-center gap-2 text-[0.68rem] font-bold tracking-[0.18em] text-[color-mix(in_oklab,var(--accent-gold)_72%,var(--foreground))] uppercase">
                <List className="size-3.5" aria-hidden />
                Daftar Isi
            </p>
            <ul className="mt-4 space-y-1">
                {headings.map((heading) => (
                    <li key={heading.id}>
                        <a
                            href={`#${heading.id}`}
                            data-testid={`toc-link-${heading.id}`}
                            className={cn(
                                'block border-l-2 py-1.5 text-sm transition-colors',
                                heading.level === 3 ? 'pl-6' : 'pl-3',
                                activeId === heading.id
                                    ? 'border-[var(--color-accent-gold)] font-semibold text-[var(--brand-forest)]'
                                    : 'border-[var(--hairline)] text-muted-foreground hover:border-[var(--color-accent-gold)]/60 hover:text-foreground',
                            )}
                        >
                            {heading.text}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
