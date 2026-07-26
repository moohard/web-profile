import { Facebook, Globe, Instagram, Twitter, Youtube } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { WidgetShell } from './widget-shell';

const ICONS: Record<string, LucideIcon> = {
    facebook: Facebook,
    instagram: Instagram,
    twitter: Twitter,
    x: Twitter,
    youtube: Youtube,
};

export function SocialLinksWidget({
    title,
    links,
}: {
    title?: string | null;
    links: Record<string, string>;
}) {
    const entries = Object.entries(links ?? {}).filter(([, url]) =>
        Boolean(url),
    );

    if (entries.length === 0) {
        return null;
    }

    return (
        <WidgetShell title={title} testId="widget-social-links">
            <ul className="flex flex-wrap gap-2">
                {entries.map(([platform, url]) => {
                    const Icon = ICONS[platform.toLowerCase()] ?? Globe;

                    return (
                        <li key={platform}>
                            <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={platform}
                                className="inline-flex size-9 items-center justify-center rounded-full border border-current/20 transition-colors hover:text-[var(--color-accent-gold)]"
                            >
                                <Icon className="size-4" />
                            </a>
                        </li>
                    );
                })}
            </ul>
        </WidgetShell>
    );
}
