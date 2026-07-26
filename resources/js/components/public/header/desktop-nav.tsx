import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { MegaPanel } from './mega-panel';
import { NavCaption } from './nav-caption';
import { isActive, slug } from './utils';

const navItemClass =
    'group/nav relative flex h-full w-full flex-col justify-between text-white/85 transition-colors duration-300 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--color-accent-gold)] focus-visible:outline-none focus-visible:ring-inset';

const navLabelClass =
    'flex flex-1 items-center justify-center gap-1.5 px-3.5 text-[0.82rem] font-semibold whitespace-nowrap xl:px-4 xl:text-sm';

export function DesktopNav({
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
                    <motion.div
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
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
}
