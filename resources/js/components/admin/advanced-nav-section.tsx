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
    const { currentUrl, isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();
    // Parent ikut dihitung agar seksi tetap terbuka di halaman turunan
    // (/admin/ai/create) yang persisnya tak ada di menu.
    const containsActive = items.some((item) =>
        isCurrentOrParentUrl(item.href),
    );
    // Pilihan tersimpan menang; bila belum ada, terbuka bila halaman aktif
    // ada di dalamnya.
    const [open, setOpen] = useState<boolean>(
        () => readOpenGroups()[group] ?? containsActive,
    );

    // Navigasi ke halaman dalam seksi membuka otomatis sekali; pilihan
    // tutup manual user setelahnya tetap dihormati (tak dioverride).
    const [prevUrl, setPrevUrl] = useState(currentUrl);

    if (prevUrl !== currentUrl) {
        setPrevUrl(currentUrl);

        if (containsActive) {
            setOpen(true);
        }
    }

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

    return (
        <SidebarGroup className="px-2 py-0">
            <Collapsible
                open={open}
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
                                open && 'rotate-180',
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
