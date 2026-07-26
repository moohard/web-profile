import { ChevronDown } from 'lucide-react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import type { PublicMenuItem } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { isActive, isExternal, pathOf, slug } from './utils';

export function MobileNav({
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
