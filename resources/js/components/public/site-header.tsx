import { Link } from '@inertiajs/react';
import { ChevronDown, ExternalLink, Menu, Scale } from 'lucide-react';
import { useState } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { Button } from '@/components/ui/button';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';

export type SiteHeaderProps = {
    homeUrl: string;
    siteName?: string;
    logoPath?: string | null;
    headerMenu?: PublicMenuItem[];
    localeLinks: {
        code: string;
        name: string;
        url: string | null;
        isCurrent: boolean;
        isAvailable: boolean;
    }[];
    currentPath: string;
    ecourtUrl?: string;
};

function isActivePath(url: string | undefined, currentPath: string): boolean {
    if (!url) {
        return false;
    }

    try {
        const path = url.startsWith('http')
            ? new URL(url).pathname
            : url.split('?')[0];

        return path === currentPath;
    } catch {
        return url === currentPath;
    }
}

function DesktopMenu({
    items,
    currentPath,
}: {
    items: PublicMenuItem[];
    currentPath: string;
}) {
    return (
        <NavigationMenu viewport={false} className="hidden lg:flex">
            <NavigationMenuList className="gap-0.5">
                {items.map((item, index) => {
                    const hasChildren =
                        item.children && item.children.length > 0;
                    const active = isActivePath(item.url, currentPath);

                    if (hasChildren) {
                        return (
                            <NavigationMenuItem key={`${item.label}-${index}`}>
                                <NavigationMenuTrigger
                                    className={cn(
                                        'h-11 bg-transparent text-sm font-medium',
                                        active && 'text-primary',
                                    )}
                                >
                                    {item.label}
                                </NavigationMenuTrigger>
                                <NavigationMenuContent>
                                    <ul className="grid w-[220px] gap-1 p-2">
                                        {item.children!.map((child, cIndex) => (
                                            <li
                                                key={`${child.label}-${cIndex}`}
                                            >
                                                <NavigationMenuLink asChild>
                                                    <a
                                                        href={child.url ?? '#'}
                                                        className={cn(
                                                            'block rounded-md px-3 py-2.5 text-sm hover:bg-accent',
                                                            isActivePath(
                                                                child.url,
                                                                currentPath,
                                                            ) &&
                                                                'bg-accent font-semibold text-primary',
                                                        )}
                                                    >
                                                        {child.label}
                                                    </a>
                                                </NavigationMenuLink>
                                            </li>
                                        ))}
                                    </ul>
                                </NavigationMenuContent>
                            </NavigationMenuItem>
                        );
                    }

                    return (
                        <NavigationMenuItem key={`${item.label}-${index}`}>
                            <NavigationMenuLink asChild>
                                <a
                                    href={item.url ?? '#'}
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        navigationMenuTriggerStyle(),
                                        'h-11 bg-transparent',
                                        active &&
                                            'bg-accent/60 font-semibold text-primary',
                                    )}
                                >
                                    {item.label}
                                </a>
                            </NavigationMenuLink>
                        </NavigationMenuItem>
                    );
                })}
            </NavigationMenuList>
        </NavigationMenu>
    );
}

function MobileMenuTree({
    items,
    currentPath,
    depth = 0,
}: {
    items: PublicMenuItem[];
    currentPath: string;
    depth?: number;
}) {
    return (
        <ul className={cn('space-y-1', depth > 0 && 'mt-1 ml-3 border-l pl-3')}>
            {items.map((item, index) => {
                const active = isActivePath(item.url, currentPath);
                const hasChildren = item.children && item.children.length > 0;

                return (
                    <li key={`${item.label}-${index}`}>
                        <a
                            href={item.url ?? '#'}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent',
                                active && 'bg-accent text-primary',
                            )}
                        >
                            {item.label}
                            {hasChildren && (
                                <ChevronDown className="ml-auto size-4 opacity-50" />
                            )}
                        </a>
                        {hasChildren && (
                            <MobileMenuTree
                                items={item.children!}
                                currentPath={currentPath}
                                depth={depth + 1}
                            />
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * Header sticky portal: logo, NavigationMenu desktop, Sheet mobile, locale, CTA e-Court.
 */
export function SiteHeader({
    homeUrl,
    siteName = 'Pengadilan Agama Penajam',
    logoPath,
    headerMenu = [],
    localeLinks,
    currentPath,
    ecourtUrl = 'https://ecourt.mahkamahagung.go.id',
}: SiteHeaderProps) {
    const [open, setOpen] = useState(false);

    return (
        <header className="sticky top-0 z-40 border-b bg-background/95 shadow-sm backdrop-blur supports-backdrop-filter:bg-background/80">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <Link
                    href={homeUrl}
                    className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {logoPath ? (
                        <img
                            src={logoPath}
                            alt=""
                            className="size-10 shrink-0 object-contain"
                        />
                    ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Scale className="size-5" aria-hidden />
                        </span>
                    )}
                    <span className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
                        {siteName}
                    </span>
                </Link>

                <DesktopMenu items={headerMenu} currentPath={currentPath} />

                <div className="flex items-center gap-2">
                    <div className="hidden sm:block">
                        <LocaleSwitcher localeLinks={localeLinks} />
                    </div>
                    <Button
                        asChild
                        size="sm"
                        className="hidden h-11 bg-[var(--color-accent-gold)] font-semibold text-[var(--color-accent-gold-foreground)] hover:bg-[var(--color-accent-gold)]/90 md:inline-flex"
                    >
                        <a
                            href={ecourtUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            E-Court
                            <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                    </Button>

                    <Sheet open={open} onOpenChange={setOpen}>
                        <SheetTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-11 lg:hidden"
                                aria-label="Buka menu navigasi"
                            >
                                <Menu className="size-5" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent
                            side="right"
                            className="w-[min(100%,20rem)]"
                        >
                            <SheetHeader>
                                <SheetTitle>Menu Navigasi</SheetTitle>
                            </SheetHeader>
                            <nav
                                aria-label="Navigasi mobile"
                                className="mt-4 flex flex-col gap-4 px-2"
                            >
                                <MobileMenuTree
                                    items={headerMenu}
                                    currentPath={currentPath}
                                />
                                <div className="border-t pt-4">
                                    <LocaleSwitcher localeLinks={localeLinks} />
                                </div>
                                <Button
                                    asChild
                                    className="h-11 bg-[var(--color-accent-gold)] font-semibold text-[var(--color-accent-gold-foreground)] hover:bg-[var(--color-accent-gold)]/90"
                                >
                                    <a
                                        href={ecourtUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        E-Court
                                        <ExternalLink
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                    </a>
                                </Button>
                            </nav>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>
        </header>
    );
}
