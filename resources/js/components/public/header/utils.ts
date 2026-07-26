import type { PublicMenuItem } from '@/layouts/public-layout';

/** Path internal untuk penanda halaman aktif; tautan eksternal tidak pernah aktif. */
export function pathOf(url: string | undefined): string | null {
    if (!url || url.startsWith('http')) {
        return null;
    }

    return url.split('?')[0];
}

export function isActive(item: PublicMenuItem, currentPath: string): boolean {
    if (pathOf(item.url) === currentPath) {
        return true;
    }

    return (item.children ?? []).some(
        (child) => pathOf(child.url) === currentPath,
    );
}

export function isExternal(url?: string): boolean {
    return Boolean(url && url.startsWith('http'));
}

export function slug(label: string): string {
    return label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}
