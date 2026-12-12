import { Link, usePage } from '@inertiajs/react';
import { FileText } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { AdvancedNavSection } from '@/components/admin/advanced-nav-section';
import {
    GROUP_LABELS,
    GROUP_ORDER,
    NAV_ITEMS,
} from '@/components/admin/sidebar-nav-config';
import type {
    NavGroup,
    NavItem as AdminNavItem,
} from '@/components/admin/sidebar-nav-config';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes/admin';
import posts from '@/routes/admin/posts';
import type { NavItem } from '@/types';

type SharedContentType = {
    slug: string;
    name: string;
};

/**
 * Bangun daftar item sidebar admin: content types dinamis + NAV_ITEMS,
 * lalu filter berdasarkan permission user.
 */
function buildAdminNavItems(
    contentTypes: SharedContentType[],
    userPermissions: string[],
): AdminNavItem[] {
    const dynamicContentItems: AdminNavItem[] = contentTypes.map((ct) => ({
        label: ct.name,
        href: posts.index.url({ query: { type: ct.slug } }),
        icon: FileText,
        group: 'content' as const,
    }));

    return [...dynamicContentItems, ...NAV_ITEMS].filter(
        (item) => !item.permission || userPermissions.includes(item.permission),
    );
}

function toNavMainItem(item: AdminNavItem): NavItem {
    return {
        title: item.label,
        href: item.href,
        icon: item.icon,
    };
}

export function AppSidebar() {
    const { contentTypes, auth } = usePage().props;
    const userPermissions = auth?.user?.permissions as string[] | undefined;

    const groupedItems = useMemo(() => {
        // Normalisasi di dalam callback agar referensi array tidak berubah tiap render
        const types = (contentTypes as SharedContentType[] | undefined) ?? [];
        const permissions = userPermissions ?? [];
        const allItems = buildAdminNavItems(types, permissions);
        const byGroup = new Map<
            NavGroup,
            { items: NavItem[]; advancedItems: NavItem[] }
        >();

        for (const item of allItems) {
            const entry = byGroup.get(item.group) ?? {
                items: [],
                advancedItems: [],
            };

            if (item.advanced === true) {
                entry.advancedItems.push(toNavMainItem(item));
            } else {
                entry.items.push(toNavMainItem(item));
            }

            byGroup.set(item.group, entry);
        }

        return GROUP_ORDER.filter((group) => {
            const entry = byGroup.get(group);

            return (
                (entry?.items.length ?? 0) +
                    (entry?.advancedItems.length ?? 0) >
                0
            );
        }).map((group) => ({
            group,
            label: GROUP_LABELS[group],
            items: byGroup.get(group)?.items ?? [],
            advancedItems: byGroup.get(group)?.advancedItems ?? [],
        }));
    }, [contentTypes, userPermissions]);

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent role="navigation" aria-label="Navigasi admin">
                {groupedItems.map(({ group, label, items, advancedItems }) => (
                    <Fragment key={group}>
                        {items.length > 0 && (
                            <NavMain items={items} label={label} />
                        )}
                        {advancedItems.length > 0 && (
                            <AdvancedNavSection
                                group={group}
                                label={label}
                                items={advancedItems}
                            />
                        )}
                    </Fragment>
                ))}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
