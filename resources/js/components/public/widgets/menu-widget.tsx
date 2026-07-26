import { ChevronRight } from 'lucide-react';
import { WidgetShell } from './widget-shell';

type MenuWidgetItem = {
    label: string;
    url: string;
    children?: MenuWidgetItem[];
};

export function MenuWidget({
    title,
    items,
}: {
    title?: string | null;
    items: MenuWidgetItem[];
}) {
    if (items.length === 0) {
        return null;
    }

    return (
        <WidgetShell title={title} testId="widget-menu">
            <ul className="space-y-2">
                {items.map((item) => (
                    <li key={`${item.label}-${item.url}`}>
                        <a
                            href={item.url}
                            className="inline-flex items-center gap-1.5 text-sm transition-colors hover:text-[var(--color-accent-gold)]"
                        >
                            <ChevronRight className="size-3.5 opacity-60" />
                            {item.label}
                        </a>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    );
}
