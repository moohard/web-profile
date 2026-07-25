import * as LucideIcons from 'lucide-react';
import { Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { createElement } from 'react';

/** Resolve nama ikon (PascalCase / kebab-case) dari pustaka lucide-react. */
export function getIconComponent(iconName?: string | null): LucideIcon {
    if (!iconName) {
        return Sparkles;
    }

    const registry = LucideIcons as unknown as Record<string, unknown>;
    const pascal = iconName
        .replace(/[-_]([a-z])/g, (_, char: string) => char.toUpperCase())
        .replace(/^[a-z]/, (char) => char.toUpperCase());

    for (const key of [iconName, pascal]) {
        const match = registry[key];

        if (
            typeof match === 'function' ||
            (typeof match === 'object' && match !== null)
        ) {
            return match as LucideIcon;
        }
    }

    return Sparkles;
}

/** Render ikon lucide berdasarkan nama yang tersimpan di database. */
export function DynamicIcon({
    name,
    className,
}: {
    name?: string | null;
    className?: string;
}) {
    return createElement(getIconComponent(name), {
        className,
        'aria-hidden': true,
    });
}
