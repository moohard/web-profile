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
                                        'h-10 rounded-full bg-transparent px-4 text-sm font-medium transition-colors hover:bg-[var(--brand-forest)]/8',
                                        active &&
                                            'bg-[var(--brand-forest)]/10 text-[var(--brand-forest)]',
                                    )}
                                >
                                    {item.label}
                                </NavigationMenuTrigger>
                                <NavigationMenuContent>
                                    <ul className="grid w-[240px] gap-1 rounded-2xl p-2">
                                        {item.children!.map((child, cIndex) => (
                                            <li
                                                key={`${child.label}-${cIndex}`}
                                            >
                                                <NavigationMenuLink asChild>
                                                    <a
                                                        href={child.url ?? '#'}
                                                        className={cn(
                                                            'block rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-[var(--brand-forest)]/8',
                                                            isActivePath(
                                                                child.url,
                                                                currentPath,
                                                            ) &&
                                                                'bg-[var(--brand-forest)]/10 font-semibold text-[var(--brand-forest)]',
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
                                        'h-10 rounded-full bg-transparent px-4 transition-colors hover:bg-[var(--brand-forest)]/8',
                                        active &&
                                            'bg-[var(--brand-forest)]/10 font-semibold text-[var(--brand-forest)]',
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
        <ul
            className={cn(
                'space-y-1',
                depth > 0 &&
                    'mt-1 ml-3 border-l border-[var(--hairline)] pl-3',
            )}
        >
            {items.map((item, index) => {
                const active = isActivePath(item.url, currentPath);
                const hasChildren = item.children && item.children.length > 0;

                return (
                    <li key={`${item.label}-${index}`}>
                        <a
                            href={item.url ?? '#'}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--brand-forest)]/8',
                                active &&
                                    'bg-[var(--brand-forest)]/10 text-[var(--brand-forest)]',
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
 * Header sticky: wordmark display serif, nav pil, CTA e-Court gold.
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
        <header
            className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[color-mix(in_oklab,var(--paper)_88%,transparent)] backdrop-blur-md"
            data-testid="site-header"
        >
            <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
                <Link
                    href={homeUrl}
                    data-testid="site-logo"
                    className="group flex min-w-0 items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {logoPath ? (
                        <img
                            src={logoPath}
                            alt=""
                            className="size-11 shrink-0 object-contain"
                        />
                    ) : (
                        <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-forest-deep)] text-[var(--color-accent-gold)] ring-1 ring-[var(--color-accent-gold)]/40 transition-transform duration-500 group-hover:rotate-[-6deg]">
                            <Scale className="size-5" aria-hidden />
                        </span>
                    )}
                    <span className="min-w-0">
                        <span className="block truncate font-display text-base leading-tight font-semibold tracking-tight text-foreground sm:text-lg">
                            {siteName}
                        </span>
                        <span className="hidden text-[0.65rem] font-semibold tracking-[0.18em] text-muted-foreground uppercase sm:block">
                            Mahkamah Agung Republik Indonesia
                        </span>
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
                        className="hidden h-11 rounded-full bg-[var(--color-accent-gold)] px-5 font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:bg-[color-mix(in_oklab,var(--accent-gold)_82%,var(--accent-orange))] hover:shadow-[0_14px_30px_-16px_rgba(200,145,47,0.9)] md:inline-flex"
                    >
                        <a
                            href={ecourtUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="header-ecourt-cta"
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
                                data-testid="mobile-menu-trigger"
                                className="size-11 rounded-full border-[var(--hairline)] lg:hidden"
                                aria-label="Buka menu navigasi"
                            >
                                <Menu className="size-5" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent
                            side="right"
                            className="w-[min(100%,20rem)] bg-[var(--paper)]"
                        >
                            <SheetHeader>
                                <SheetTitle className="font-display text-lg">
                                    Menu Navigasi
                                </SheetTitle>
                            </SheetHeader>
                            <nav
                                aria-label="Navigasi mobile"
                                className="mt-4 flex flex-col gap-4 px-2"
                            >
                                <MobileMenuTree
                                    items={headerMenu}
                                    currentPath={currentPath}
                                />
                                <div className="border-t border-[var(--hairline)] pt-4">
                                    <LocaleSwitcher localeLinks={localeLinks} />
                                </div>
                                <Button
                                    asChild
                                    className="h-11 rounded-full bg-[var(--color-accent-gold)] font-bold text-[var(--color-accent-gold-foreground)]"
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
