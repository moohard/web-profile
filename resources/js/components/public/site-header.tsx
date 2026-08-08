import { Link, router } from '@inertiajs/react';
import {
    ArrowUpRight,
    ChevronDown,
    ExternalLink,
    Menu,
    Scale,
    Search,
    X,
} from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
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

/** Path internal untuk penanda halaman aktif; tautan eksternal tidak pernah aktif. */
function pathOf(url: string | undefined): string | null {
    if (!url || url.startsWith('http')) {
        return null;
    }

    return url.split('?')[0];
}

function isActive(item: PublicMenuItem, currentPath: string): boolean {
    if (pathOf(item.url) === currentPath) {
        return true;
    }

    return (item.children ?? []).some(
        (child) => pathOf(child.url) === currentPath,
    );
}

function isExternal(url?: string): boolean {
    return Boolean(url && url.startsWith('http'));
}

function slug(label: string): string {
    return label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function SearchForm({
    onDone,
    autoFocus,
    className,
}: {
    onDone?: () => void;
    autoFocus?: boolean;
    className?: string;
}) {
    const [term, setTerm] = useState('');
    const [error, setError] = useState<string | null>(null);
    const errorId = useId();

    return (
        <form
            role="search"
            className={cn('flex items-center gap-2', className)}
            onSubmit={(event) => {
                event.preventDefault();

                if (term.trim() === '') {
                    setError('Masukkan kata kunci pencarian.');

                    return;
                }

                setError(null);
                router.get('/pencarian', { q: term.trim() });
                onDone?.();
            }}
        >
            <Input
                autoFocus={autoFocus}
                value={term}
                onChange={(event) => {
                    setTerm(event.target.value);

                    if (error) {
                        setError(null);
                    }
                }}
                placeholder="Cari layanan, berita, atau halaman…"
                aria-label="Kata kunci pencarian"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                data-testid="header-search-input"
                className="h-11 rounded-full border-[var(--hairline)] bg-card px-5 text-sm"
            />
            <Button
                type="submit"
                size="icon"
                data-testid="header-search-submit"
                className="size-11 shrink-0 rounded-full bg-[var(--brand-forest)] text-white hover:bg-[var(--brand-forest-deep)]"
                aria-label="Cari"
            >
                <Search className="size-4" />
            </Button>
            <InputError
                id={errorId}
                message={error ?? undefined}
                role="alert"
                className="basis-full px-4"
            />
        </form>
    );
}

const navItemClass =
    'group/nav relative flex h-full w-full flex-col justify-between text-white/85 transition-colors duration-300 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none focus-visible:ring-inset';

const navLabelClass =
    'flex flex-1 items-center justify-center gap-1.5 px-3.5 text-[0.82rem] font-semibold whitespace-nowrap xl:px-4 xl:text-sm';

/** Pita sub-label emas di bawah setiap menu utama. */
function NavCaption({
    caption,
    active,
}: {
    caption?: string | null;
    active?: boolean;
}) {
    return (
        <span
            aria-hidden={!caption}
            className={cn(
                'block truncate px-3.5 py-[3px] text-center text-[0.62rem] font-semibold tracking-[0.04em] transition-colors duration-300 xl:px-4',
                active
                    ? 'bg-[color-mix(in_oklab,var(--accent-gold)_78%,var(--accent-orange))] text-[var(--color-accent-gold-foreground)]'
                    : 'bg-[var(--color-accent-gold)] text-[var(--color-accent-gold-foreground)] group-hover/nav:bg-[color-mix(in_oklab,var(--accent-gold)_80%,var(--accent-orange))]',
            )}
        >
            {caption || '\u00A0'}
        </span>
    );
}

function MegaPanel({
    item,
    currentPath,
    onNavigate,
}: {
    item: PublicMenuItem;
    currentPath: string;
    onNavigate: () => void;
}) {
    const children = item.children ?? [];

    return (
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:px-10">
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[1.25rem] bg-[var(--brand-forest-ink)] p-7 text-white">
                <span
                    aria-hidden
                    className="motif-geometric pointer-events-none absolute inset-0 opacity-[0.08]"
                />
                <span
                    aria-hidden
                    className="rule-gold absolute inset-x-7 top-0 h-px"
                />
                <div className="relative">
                    <p className="text-[0.65rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                        {children.length} kanal informasi
                    </p>
                    <h3 className="mt-3 font-display text-2xl leading-tight font-semibold">
                        {item.label}
                    </h3>
                    <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
                        Informasi resmi Pengadilan Agama Penajam yang terbuka
                        untuk masyarakat pencari keadilan.
                    </p>
                </div>
                {item.url && (
                    <a
                        href={item.url}
                        onClick={onNavigate}
                        className="relative mt-8 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]"
                    >
                        Buka halaman utama
                        <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                )}
            </div>

            <ul className="grid gap-1.5 sm:grid-cols-2">
                {children.map((child) => {
                    const active = pathOf(child.url) === currentPath;

                    return (
                        <li key={child.label}>
                            <a
                                href={child.url ?? '#'}
                                target={
                                    isExternal(child.url) ? '_blank' : undefined
                                }
                                rel={
                                    isExternal(child.url)
                                        ? 'noopener noreferrer'
                                        : undefined
                                }
                                onClick={onNavigate}
                                aria-current={active ? 'page' : undefined}
                                data-testid={`mega-link-${slug(child.label)}`}
                                className={cn(
                                    'group flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors hover:bg-[var(--brand-forest)]/8',
                                    active &&
                                        'bg-[var(--brand-forest)]/10 font-semibold text-[var(--brand-forest)] ring-1 ring-[var(--color-accent-gold)]/45',
                                )}
                            >
                                <span
                                    aria-hidden
                                    className="size-1.5 shrink-0 rotate-45 bg-[var(--color-accent-gold)] transition-transform duration-300 group-hover:rotate-[135deg]"
                                />
                                <span className="min-w-0 flex-1">
                                    {child.label}
                                </span>
                                {active && (
                                    <span className="shrink-0 rounded-full bg-[var(--color-accent-gold)] px-2 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] text-[var(--color-accent-gold-foreground)] uppercase">
                                        Dibuka
                                    </span>
                                )}
                                {isExternal(child.url) && (
                                    <ExternalLink
                                        className="size-3.5 shrink-0 opacity-40"
                                        aria-hidden
                                    />
                                )}
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function DesktopNav({
    items,
    currentPath,
}: {
    items: PublicMenuItem[];
    currentPath: string;
}) {
    const [openLabel, setOpenLabel] = useState<string | null>(null);
    const reduce = useReducedMotion();
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timer.current) {
                clearTimeout(timer.current);
            }
        },
        [],
    );

    const openItem = items.find(
        (item) => item.label === openLabel && (item.children ?? []).length > 0,
    );

    function scheduleClose() {
        timer.current = setTimeout(() => setOpenLabel(null), 140);
    }

    function cancelClose() {
        if (timer.current) {
            clearTimeout(timer.current);
        }
    }

    return (
        <nav
            aria-label="Navigasi utama"
            className="hidden border-t border-white/10 bg-[var(--brand-forest-deep)] lg:block"
            data-testid="desktop-nav"
            onMouseLeave={scheduleClose}
            onMouseEnter={cancelClose}
        >
            <ul className="mx-auto flex h-[3.75rem] max-w-7xl items-stretch px-5 sm:px-8 lg:px-10">
                {items.map((item) => {
                    const hasChildren = (item.children ?? []).length > 0;
                    const active = isActive(item, currentPath);
                    const expanded = openLabel === item.label;

                    return (
                        <li
                            key={item.label}
                            className="flex border-r border-white/10 first:border-l"
                            onMouseEnter={() => {
                                cancelClose();
                                setOpenLabel(hasChildren ? item.label : null);
                            }}
                        >
                            {hasChildren ? (
                                <button
                                    type="button"
                                    aria-expanded={expanded}
                                    data-testid={`nav-${slug(item.label)}`}
                                    onClick={() =>
                                        setOpenLabel(
                                            expanded ? null : item.label,
                                        )
                                    }
                                    className={cn(navItemClass, {
                                        'bg-white/10': active || expanded,
                                    })}
                                >
                                    <span className={navLabelClass}>
                                        {item.label}
                                        <ChevronDown
                                            className={cn(
                                                'size-3.5 opacity-60 transition-transform duration-300',
                                                expanded && 'rotate-180',
                                            )}
                                            aria-hidden
                                        />
                                    </span>
                                    <NavCaption
                                        caption={item.caption}
                                        active={active || expanded}
                                    />
                                </button>
                            ) : (
                                <a
                                    href={item.url ?? '#'}
                                    aria-current={active ? 'page' : undefined}
                                    data-testid={`nav-${slug(item.label)}`}
                                    className={cn(navItemClass, {
                                        'bg-white/10': active,
                                    })}
                                >
                                    <span className={navLabelClass}>
                                        {item.label}
                                    </span>
                                    <NavCaption
                                        caption={item.caption}
                                        active={active}
                                    />
                                </a>
                            )}
                        </li>
                    );
                })}
            </ul>

            <AnimatePresence>
                {openItem && (
                    <m.div
                        key={openItem.label}
                        initial={reduce ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        data-testid="mega-menu-panel"
                        className="absolute inset-x-0 top-full border-b border-[var(--hairline)] bg-[var(--paper)] shadow-[0_24px_48px_-12px_rgba(16,40,24,0.18)]"
                    >
                        <MegaPanel
                            item={openItem}
                            currentPath={currentPath}
                            onNavigate={() => setOpenLabel(null)}
                        />
                    </m.div>
                )}
            </AnimatePresence>
        </nav>
    );
}

function MobileNav({
    items,
    currentPath,
    onNavigate,
}: {
    items: PublicMenuItem[];
    currentPath: string;
    onNavigate: () => void;
}) {
    return (
        <ul className="space-y-1">
            {items.map((item) => {
                const children = item.children ?? [];
                const active = isActive(item, currentPath);

                if (children.length === 0) {
                    return (
                        <li key={item.label}>
                            <a
                                href={item.url ?? '#'}
                                onClick={onNavigate}
                                data-testid={`mobile-nav-${slug(item.label)}`}
                                className={cn(
                                    'flex min-h-12 flex-col justify-center rounded-xl px-3 text-sm font-medium transition-colors hover:bg-[var(--brand-forest)]/8',
                                    active &&
                                        'bg-[var(--brand-forest)]/10 font-semibold text-[var(--brand-forest)]',
                                )}
                            >
                                {item.label}
                                {item.caption && (
                                    <span className="text-[0.68rem] font-medium text-[color-mix(in_oklab,var(--accent-gold)_70%,var(--foreground))]">
                                        {item.caption}
                                    </span>
                                )}
                            </a>
                        </li>
                    );
                }

                return (
                    <li key={item.label}>
                        <Collapsible defaultOpen={active}>
                            <CollapsibleTrigger
                                data-testid={`mobile-nav-${slug(item.label)}`}
                                className="group flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold transition-colors hover:bg-[var(--brand-forest)]/8"
                            >
                                <span className="flex flex-col items-start">
                                    {item.label}
                                    {item.caption && (
                                        <span className="text-[0.68rem] font-medium text-[color-mix(in_oklab,var(--accent-gold)_70%,var(--foreground))]">
                                            {item.caption}
                                        </span>
                                    )}
                                </span>
                                <ChevronDown className="size-4 opacity-50 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                                <ul className="mt-1 ml-3 space-y-0.5 border-l border-[var(--hairline)] pl-3">
                                    {children.map((child) => (
                                        <li key={child.label}>
                                            <a
                                                href={child.url ?? '#'}
                                                target={
                                                    isExternal(child.url)
                                                        ? '_blank'
                                                        : undefined
                                                }
                                                rel={
                                                    isExternal(child.url)
                                                        ? 'noopener noreferrer'
                                                        : undefined
                                                }
                                                onClick={onNavigate}
                                                aria-current={
                                                    pathOf(child.url) ===
                                                    currentPath
                                                        ? 'page'
                                                        : undefined
                                                }
                                                className={cn(
                                                    'flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-[var(--brand-forest)]/8 hover:text-foreground',
                                                    pathOf(child.url) ===
                                                        currentPath &&
                                                        'bg-[var(--brand-forest)]/8 font-semibold text-[var(--brand-forest)]',
                                                )}
                                            >
                                                {child.label}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </CollapsibleContent>
                        </Collapsible>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * Header sticky: wordmark serif, mega-menu, pencarian, pengalih bahasa, CTA e-Court.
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
    const [searchOpen, setSearchOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 24);

        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <header
            className={cn(
                'sticky top-0 z-40 border-b border-[var(--hairline)] bg-[color-mix(in_oklab,var(--paper)_92%,transparent)] backdrop-blur-md transition-shadow duration-300',
                scrolled && 'shadow-[0_10px_30px_-24px_rgba(16,40,24,0.6)]',
            )}
            data-testid="site-header"
        >
            <div
                className={cn(
                    'mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 transition-[height] duration-300 sm:px-8 lg:gap-5 lg:px-10',
                    scrolled ? 'h-16' : 'h-[4.5rem]',
                )}
            >
                <Link
                    href={homeUrl}
                    aria-label={`Beranda — ${siteName}`}
                    data-testid="site-logo"
                    className="group flex shrink-0 items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    {logoPath ? (
                        <img
                            src={logoPath}
                            alt=""
                            className={cn(
                                'shrink-0 object-contain transition-all duration-300',
                                scrolled ? 'size-10' : 'size-12',
                            )}
                        />
                    ) : (
                        <span
                            className={cn(
                                'relative flex shrink-0 items-center justify-center rounded-xl bg-[var(--brand-forest-deep)] text-[var(--color-accent-gold)] ring-1 ring-[var(--color-accent-gold)]/40 transition-all duration-500 group-hover:rotate-[-6deg]',
                                scrolled ? 'size-10' : 'size-12',
                            )}
                        >
                            <Scale className="size-5" aria-hidden />
                        </span>
                    )}
                    <span className="hidden sm:block">
                        <span className="block font-display text-base leading-tight font-semibold tracking-tight whitespace-nowrap text-foreground lg:text-[1.05rem]">
                            {siteName}
                        </span>
                        <span className="block text-[0.6rem] font-semibold tracking-[0.16em] whitespace-nowrap text-muted-foreground uppercase">
                            Mahkamah Agung Republik Indonesia
                        </span>
                    </span>
                </Link>

                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        data-testid="header-search-toggle"
                        aria-label={
                            searchOpen ? 'Tutup pencarian' : 'Buka pencarian'
                        }
                        aria-expanded={searchOpen}
                        onClick={() => setSearchOpen((value) => !value)}
                        className="size-11 rounded-full text-foreground hover:bg-[var(--brand-forest)]/8"
                    >
                        {searchOpen ? (
                            <X className="size-5" />
                        ) : (
                            <Search className="size-5" />
                        )}
                    </Button>

                    <div className="hidden md:block">
                        <LocaleSwitcher localeLinks={localeLinks} />
                    </div>

                    <Button
                        asChild
                        size="sm"
                        className="hidden h-11 rounded-full bg-[var(--color-accent-gold)] px-5 font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[color-mix(in_oklab,var(--accent-gold)_82%,var(--accent-orange))] hover:shadow-[0_14px_30px_-16px_rgba(200,145,47,0.9)] md:inline-flex"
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
                            className="w-[min(100%,22rem)] overflow-y-auto bg-[var(--paper)]"
                        >
                            <SheetHeader>
                                <SheetTitle className="font-display text-lg">
                                    Menu Navigasi
                                </SheetTitle>
                            </SheetHeader>
                            <nav
                                aria-label="Navigasi mobile"
                                className="mt-2 flex flex-col gap-4 px-4 pb-8"
                            >
                                <SearchForm onDone={() => setOpen(false)} />
                                <MobileNav
                                    items={headerMenu}
                                    currentPath={currentPath}
                                    onNavigate={() => setOpen(false)}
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

            <DesktopNav items={headerMenu} currentPath={currentPath} />

            <AnimatePresence>
                {searchOpen && (
                    <m.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="overflow-hidden border-t border-[var(--hairline)] bg-[var(--paper)]"
                        data-testid="header-search-panel"
                    >
                        <div className="mx-auto max-w-7xl px-5 py-4 sm:px-8 lg:px-10">
                            <SearchForm
                                autoFocus
                                onDone={() => setSearchOpen(false)}
                                className="max-w-2xl"
                            />
                        </div>
                    </m.div>
                )}
            </AnimatePresence>
        </header>
    );
}
