export interface QuickAccessItem {
    label: string;
    description: string;
    href: string;
    icon: string;
    external: boolean;
    cta: string;
    accent: 'green' | 'gold' | 'orange';
    tier: 'primary' | 'secondary';
}

export function getPrimaryQuickAccess(
    items: QuickAccessItem[],
): QuickAccessItem[] {
    return items.filter((item) => item.tier === 'primary').slice(0, 4);
}

export function getSecondaryQuickAccess(
    items: QuickAccessItem[],
): QuickAccessItem[] {
    return items.filter((item) => item.tier === 'secondary');
}
