import { router, useHttp, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    FileText,
    Files,
    Image,
    Loader2,
    Menu as MenuIcon,
    Search,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    buildAdminQuickActions,
    filterAdminQuickActions,
} from '@/lib/admin-quick-actions';
import { cn } from '@/lib/utils';
import { search as adminSearch } from '@/routes/admin';

export type GlobalSearchResultItem = {
    id: string;
    title: string;
    subtitle: string | null;
    badge: string | null;
    href: string;
};

export type GlobalSearchResultGroup = {
    key: 'posts' | 'pages' | 'media' | 'menus';
    label: string;
    items: GlobalSearchResultItem[];
};

export type GlobalSearchResponse = {
    groups: GlobalSearchResultGroup[];
};

type SharedContentType = {
    slug: string;
    name: string;
};

type GlobalSearchPageProps = {
    contentTypes?: SharedContentType[];
    auth?: {
        user?: {
            permissions?: string[];
        } | null;
    };
};

type DisplayOptionItem = {
    id: string;
    optionId: string;
    flatIndex: number;
    title: string;
    subtitle: string | null;
    badge: string | null;
    href: string;
    icon: LucideIcon;
};

type DisplayGroup = {
    key: string;
    label: string;
    items: DisplayOptionItem[];
};

const SEARCH_DEBOUNCE_MS = 200;
const MIN_SERVER_QUERY_LENGTH = 2;

const SERVER_GROUP_ICONS: Record<GlobalSearchResultGroup['key'], LucideIcon> = {
    posts: Files,
    pages: FileText,
    media: Image,
    menus: MenuIcon,
};

/**
 * Dialog pencarian cepat & palet perintah admin (Ctrl+K / Cmd+K).
 * Menggabungkan aksi cepat sisi klien berbasis izin dengan pencarian server lintas modul.
 */
export function GlobalSearchDialog() {
    const page = usePage<GlobalSearchPageProps>();
    const rawPermissions = page?.props?.auth?.user?.permissions;
    const rawContentTypes = page?.props?.contentTypes;

    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [serverGroups, setServerGroups] = useState<GlobalSearchResultGroup[]>(
        [],
    );
    const [searchError, setSearchError] = useState<string | null>(null);
    const [isDebouncing, setIsDebouncing] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const inputRef = useRef<HTMLInputElement>(null);
    const openRef = useRef(false);
    const shouldRestoreTriggerFocusRef = useRef(true);
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const requestSeqRef = useRef(0);

    const { get, processing, cancel } = useHttp<
        Record<string, never>,
        GlobalSearchResponse
    >({});

    const cancelRef = useRef(cancel);

    useEffect(() => {
        cancelRef.current = cancel;
    }, [cancel]);

    useEffect(() => {
        openRef.current = open;

        if (!open) {
            return;
        }

        shouldRestoreTriggerFocusRef.current = true;
        inputRef.current?.focus();

        const frameId = window.requestAnimationFrame(() => {
            if (openRef.current) {
                inputRef.current?.focus();
            }
        });

        return () => {
            window.cancelAnimationFrame(frameId);
        };
    }, [open]);

    useEffect(() => {
        function handleWindowKeyDown(event: KeyboardEvent): void {
            if (
                (event.ctrlKey || event.metaKey) &&
                !event.altKey &&
                !event.shiftKey &&
                event.key.toLowerCase() === 'k'
            ) {
                event.preventDefault();
                requestSeqRef.current += 1;

                if (debounceTimerRef.current !== null) {
                    clearTimeout(debounceTimerRef.current);
                    debounceTimerRef.current = null;
                }

                cancelRef.current();
                setOpen((previousOpen) => {
                    const nextOpen = !previousOpen;
                    openRef.current = nextOpen;

                    if (nextOpen) {
                        shouldRestoreTriggerFocusRef.current = true;
                    }

                    return nextOpen;
                });
                setQuery('');
                setServerGroups([]);
                setSearchError(null);
                setIsDebouncing(false);
                setActiveIndex(0);
            }
        }

        window.addEventListener('keydown', handleWindowKeyDown);

        return () => {
            window.removeEventListener('keydown', handleWindowKeyDown);
        };
    }, []);

    useEffect(() => {
        return () => {
            if (debounceTimerRef.current !== null) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
            }

            cancelRef.current();
        };
    }, []);

    const allQuickActions = useMemo(
        () =>
            buildAdminQuickActions({
                userPermissions: Array.isArray(rawPermissions)
                    ? rawPermissions
                    : [],
                contentTypes: Array.isArray(rawContentTypes)
                    ? rawContentTypes
                    : [],
            }),
        [rawPermissions, rawContentTypes],
    );

    const matchingQuickActions = useMemo(
        () => filterAdminQuickActions(allQuickActions, query),
        [allQuickActions, query],
    );

    const { displayGroups, flatItems } = useMemo(() => {
        const groups: DisplayGroup[] = [];
        const items: DisplayOptionItem[] = [];

        if (matchingQuickActions.length > 0) {
            const quickActionOptions: DisplayOptionItem[] =
                matchingQuickActions.map((action) => {
                    const flatIndex = items.length;
                    const option: DisplayOptionItem = {
                        id: action.id,
                        optionId: `global-search-option-${flatIndex}`,
                        flatIndex,
                        title: action.label,
                        subtitle: action.subtitle,
                        badge: null,
                        href: action.href,
                        icon: action.icon,
                    };
                    items.push(option);

                    return option;
                });

            groups.push({
                key: 'quick-actions',
                label: 'Pintasan & Menu',
                items: quickActionOptions,
            });
        }

        for (const group of serverGroups) {
            if (group.items.length === 0) {
                continue;
            }

            const groupIcon = SERVER_GROUP_ICONS[group.key] ?? FileText;
            const groupOptions: DisplayOptionItem[] = group.items.map(
                (item) => {
                    const flatIndex = items.length;
                    const option: DisplayOptionItem = {
                        id: item.id,
                        optionId: `global-search-option-${flatIndex}`,
                        flatIndex,
                        title: item.title,
                        subtitle: item.subtitle,
                        badge: item.badge,
                        href: item.href,
                        icon: groupIcon,
                    };
                    items.push(option);

                    return option;
                },
            );

            groups.push({
                key: group.key,
                label: group.label,
                items: groupOptions,
            });
        }

        return { displayGroups: groups, flatItems: items };
    }, [matchingQuickActions, serverGroups]);

    const resolvedIndex =
        flatItems.length === 0
            ? -1
            : Math.min(Math.max(activeIndex, 0), flatItems.length - 1);

    const activeOptionId =
        resolvedIndex >= 0 ? flatItems[resolvedIndex]?.optionId : undefined;

    const trimmedQuery = query.trim();
    const isSearching = isDebouncing || processing;

    function clearPendingSearch(): void {
        requestSeqRef.current += 1;

        if (debounceTimerRef.current !== null) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }

        cancel();
    }

    function handleOpenChange(nextOpen: boolean): void {
        clearPendingSearch();
        openRef.current = nextOpen;

        if (nextOpen) {
            shouldRestoreTriggerFocusRef.current = true;
        }

        setOpen(nextOpen);
        setQuery('');
        setServerGroups([]);
        setSearchError(null);
        setIsDebouncing(false);
        setActiveIndex(0);
    }

    function handleQueryChange(nextQuery: string): void {
        clearPendingSearch();
        setQuery(nextQuery);
        setActiveIndex(0);
        setSearchError(null);
        setServerGroups([]);

        const trimmed = nextQuery.trim();

        if (trimmed.length < MIN_SERVER_QUERY_LENGTH) {
            setIsDebouncing(false);

            return;
        }

        const seq = requestSeqRef.current;
        setIsDebouncing(true);

        debounceTimerRef.current = setTimeout(() => {
            debounceTimerRef.current = null;

            if (seq !== requestSeqRef.current) {
                return;
            }

            setIsDebouncing(false);

            const requestPromise = get(
                adminSearch.url({ query: { q: trimmed } }),
                {
                    onSuccess: (response) => {
                        if (seq !== requestSeqRef.current) {
                            return;
                        }

                        const groups = Array.isArray(response?.groups)
                            ? response.groups
                            : [];
                        setServerGroups(groups);
                    },
                    onHttpException: () => {
                        if (seq !== requestSeqRef.current) {
                            return;
                        }

                        setSearchError(
                            'Gagal memuat hasil pencarian dari server. Pintasan menu tetap dapat digunakan.',
                        );
                    },
                    onNetworkError: () => {
                        if (seq !== requestSeqRef.current) {
                            return;
                        }

                        setSearchError(
                            'Koneksi ke server terputus saat mencari. Pintasan menu tetap dapat digunakan.',
                        );
                    },
                },
            );

            requestPromise?.catch?.(() => undefined);
        }, SEARCH_DEBOUNCE_MS);
    }

    function handleSelectItem(item: DisplayOptionItem): void {
        shouldRestoreTriggerFocusRef.current = false;
        handleOpenChange(false);
        router.visit(item.href);
    }

    function moveActiveSelection(nextIndex: number): void {
        setActiveIndex(nextIndex);
        const nextOption = flatItems[nextIndex];

        if (nextOption !== undefined) {
            document
                .getElementById(nextOption.optionId)
                ?.scrollIntoView?.({ block: 'nearest' });
        }
    }

    function handleInputKeyDown(
        event: ReactKeyboardEvent<HTMLInputElement>,
    ): void {
        if (event.key === 'ArrowDown') {
            event.preventDefault();

            if (flatItems.length > 0) {
                moveActiveSelection((resolvedIndex + 1) % flatItems.length);
            }

            return;
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();

            if (flatItems.length > 0) {
                moveActiveSelection(
                    (resolvedIndex - 1 + flatItems.length) % flatItems.length,
                );
            }

            return;
        }

        if (event.key === 'Home') {
            event.preventDefault();

            if (flatItems.length > 0) {
                moveActiveSelection(0);
            }

            return;
        }

        if (event.key === 'End') {
            event.preventDefault();

            if (flatItems.length > 0) {
                moveActiveSelection(flatItems.length - 1);
            }

            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            const selectedItem =
                resolvedIndex >= 0 ? flatItems[resolvedIndex] : undefined;

            if (selectedItem !== undefined) {
                handleSelectItem(selectedItem);
            }
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="global-search-trigger"
                    className="gap-2 text-muted-foreground hover:text-foreground"
                >
                    <Search className="size-3.5" aria-hidden="true" />
                    <span>Cari cepat</span>
                    <kbd
                        aria-hidden="true"
                        className="pointer-events-none hidden h-5 items-center rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground select-none sm:inline-flex"
                    >
                        Ctrl K
                    </kbd>
                </Button>
            </DialogTrigger>

            <DialogContent
                data-testid="global-search-dialog"
                className="gap-0 overflow-hidden p-0 sm:max-w-xl"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    inputRef.current?.focus();
                }}
                onCloseAutoFocus={(event) => {
                    if (
                        openRef.current ||
                        !shouldRestoreTriggerFocusRef.current
                    ) {
                        event.preventDefault();
                    }
                }}
            >
                <DialogHeader className="sr-only">
                    <DialogTitle>Pencarian Cepat Admin</DialogTitle>
                    <DialogDescription>
                        Cari konten, halaman, pustaka media, navigasi menu, atau
                        jalankan pintasan halaman admin.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex h-12 items-center gap-2.5 border-b px-3 pr-11">
                    <Search
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <input
                        ref={inputRef}
                        autoFocus
                        type="text"
                        role="combobox"
                        aria-expanded={true}
                        aria-controls="global-search-listbox"
                        aria-autocomplete="list"
                        aria-activedescendant={activeOptionId}
                        aria-label="Cari konten, halaman, media, atau menu admin"
                        data-testid="global-search-input"
                        value={query}
                        onChange={(event) =>
                            handleQueryChange(event.target.value)
                        }
                        onKeyDown={handleInputKeyDown}
                        placeholder="Ketik yang ingin dicari atau dibuka (mis. berita, kontak, logo)…"
                        className="h-full flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden"
                    />
                    {isSearching && (
                        <Loader2
                            className="size-4 shrink-0 animate-spin text-muted-foreground"
                            aria-hidden="true"
                        />
                    )}
                </div>

                {searchError !== null && (
                    <div
                        role="alert"
                        data-testid="global-search-error"
                        className="mx-3 mt-2 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
                    >
                        <AlertCircle
                            className="mt-0.5 size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span>{searchError}</span>
                    </div>
                )}

                <div
                    id="global-search-listbox"
                    role="listbox"
                    aria-label="Hasil pencarian cepat"
                    className="max-h-[60vh] overflow-y-auto p-2"
                >
                    {displayGroups.map((group) => (
                        <div
                            key={group.key}
                            role="group"
                            aria-labelledby={`global-search-group-${group.key}`}
                            className="py-1"
                        >
                            <div
                                id={`global-search-group-${group.key}`}
                                className="px-2.5 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground"
                            >
                                {group.label}
                            </div>
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const isActive =
                                    item.flatIndex === resolvedIndex;

                                return (
                                    <div
                                        key={item.id}
                                        id={item.optionId}
                                        role="option"
                                        aria-selected={isActive}
                                        data-testid={`global-search-option-${item.id}`}
                                        onMouseDown={(event) => {
                                            event.preventDefault();
                                        }}
                                        onMouseEnter={() => {
                                            setActiveIndex(item.flatIndex);
                                        }}
                                        onClick={() => {
                                            handleSelectItem(item);
                                        }}
                                        className={cn(
                                            'flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm transition-colors select-none',
                                            isActive
                                                ? 'bg-accent text-accent-foreground'
                                                : 'text-foreground hover:bg-accent/60',
                                        )}
                                    >
                                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                            <Icon
                                                className="size-4 shrink-0 text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate font-medium">
                                                    {item.title}
                                                </div>
                                                {item.subtitle !== null &&
                                                    item.subtitle !== '' &&
                                                    item.subtitle !==
                                                        item.title && (
                                                        <div className="truncate text-xs text-muted-foreground">
                                                            {item.subtitle}
                                                        </div>
                                                    )}
                                            </div>
                                        </div>
                                        {item.badge !== null && (
                                            <Badge
                                                variant="secondary"
                                                className="shrink-0 text-[11px]"
                                            >
                                                {item.badge}
                                            </Badge>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}

                    {isSearching && serverGroups.length === 0 && (
                        <div className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                            Mencari konten, halaman, media, dan menu…
                        </div>
                    )}

                    {!isSearching &&
                        searchError === null &&
                        displayGroups.length === 0 && (
                            <div className="space-y-1 px-4 py-8 text-center">
                                <p className="text-sm font-medium text-foreground">
                                    {trimmedQuery !== ''
                                        ? `Tidak ditemukan hasil untuk "${trimmedQuery}"`
                                        : 'Belum ada pintasan yang tersedia.'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {trimmedQuery.length > 0 &&
                                    trimmedQuery.length <
                                        MIN_SERVER_QUERY_LENGTH
                                        ? 'Ketik minimal 2 karakter untuk turut mencari di konten, halaman, media, dan menu.'
                                        : 'Coba kata kunci lain yang lebih singkat, atau cari nama menu seperti "Beranda", "Kontak", atau "Media".'}
                                </p>
                            </div>
                        )}
                </div>

                <div className="flex items-center justify-between gap-4 border-t bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                    <span>
                        <kbd className="rounded border bg-background px-1 py-0.5 font-mono text-[10px]">
                            ↑
                        </kbd>{' '}
                        <kbd className="rounded border bg-background px-1 py-0.5 font-mono text-[10px]">
                            ↓
                        </kbd>{' '}
                        pilih ·{' '}
                        <kbd className="rounded border bg-background px-1 py-0.5 font-mono text-[10px]">
                            Enter
                        </kbd>{' '}
                        buka ·{' '}
                        <kbd className="rounded border bg-background px-1 py-0.5 font-mono text-[10px]">
                            Esc
                        </kbd>{' '}
                        tutup
                    </span>
                </div>
            </DialogContent>
        </Dialog>
    );
}
