import { Link } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import type { NavItem } from '@/types';

const STORAGE_KEY = 'admin-sidebar-advanced-open';

function readOpenGroups(): Record<string, boolean> {
    if (typeof window === 'undefined') {
        return {};
    }

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : {};

        return typeof parsed === 'object' && parsed !== null
            ? (parsed as Record<string, boolean>)
            : {};
    } catch {
        return {};
    }
}

/**
 * Grup Lanjutan di sidebar: item teknis (Template, Konfigurasi AI, dsb.)
 * disembunyikan dalam collapsible tertutup-default agar menu harian ringkas.
 * Pilihan buka/tutup disimpan per grup; terbuka otomatis saat halaman aktif
 * berada di dalamnya. Filter permission tetap di AppSidebar.
 */
export function AdvancedNavSection({
    group,
    label,
    items,
}: {
    group: string;
    label: string;
    items: NavItem[];
}) {
    const { isCurrentUrl } = useCurrentUrl();
    const [open, setOpen] = useState<boolean>(
        () => readOpenGroups()[group] ?? false,
    );

    function handleOpenChange(next: boolean) {
        setOpen(next);

        if (typeof window === 'undefined') {
            return;
        }

        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ ...readOpenGroups(), [group]: next }),
            );
        } catch {
            // Penyimpanan diblokir: abaikan, seksi tetap berfungsi sesi ini.
        }
    }

    const effectiveOpen = open || items.some((item) => isCurrentUrl(item.href));

    return (
        <SidebarGroup className="px-2 py-0">
            <Collapsible
                open={effectiveOpen}
                onOpenChange={handleOpenChange}
                data-testid={`advanced-nav-${group}`}
            >
                <SidebarGroupLabel asChild>
                    <CollapsibleTrigger
                        className="w-full justify-between"
                        aria-label={`Lanjutan ${label}`}
                    >
                        <span>Lanjutan</span>
                        <ChevronDown
                            className={cn(
                                'transition-transform',
                                effectiveOpen && 'rotate-180',
                            )}
                            aria-hidden="true"
                        />
                    </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                    <SidebarMenu>
                        {items.map((item) => {
                            const active = isCurrentUrl(item.href);

                            return (
                                <SidebarMenuItem
                                    key={`${item.title}-${item.href}`}
                                >
                                    <SidebarMenuButton
                                        asChild
                                        isActive={active}
                                        tooltip={{ children: item.title }}
                                    >
                                        <Link
                                            href={item.href}
                                            aria-current={
                                                active ? 'page' : undefined
                                            }
                                            prefetch
                                        >
                                            {item.icon && <item.icon />}
                                            <span>{item.title}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            );
                        })}
                    </SidebarMenu>
                </CollapsibleContent>
            </Collapsible>
        </SidebarGroup>
    );
}
