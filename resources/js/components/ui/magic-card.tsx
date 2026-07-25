import {
    useCallback,
    useRef,
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

export type MagicCardProps = {
    children: ReactNode;
    className?: string;
    gradientSize?: number;
    gradientColor?: string;
    gradientOpacity?: number;
};

/**
 * Kartu dengan spotlight hover mengikuti kursor (setara Magic UI MagicCard).
 */
export function MagicCard({
    children,
    className,
    gradientSize = 200,
    gradientColor = 'oklch(0.38 0.12 142 / 0.15)',
    gradientOpacity = 0.8,
}: MagicCardProps) {
    const ref = useRef<HTMLDivElement>(null);

    const handleMove = useCallback((event: MouseEvent<HTMLDivElement>) => {
        const el = ref.current;
        if (!el) {
            return;
        }

        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`);
        el.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`);
    }, []);

    return (
        <div
            ref={ref}
            onMouseMove={handleMove}
            className={cn(
                'group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-shadow duration-300 hover:shadow-md',
                className,
            )}
            style={
                {
                    '--gradient-size': `${gradientSize}px`,
                    '--gradient-color': gradientColor,
                    '--gradient-opacity': gradientOpacity,
                } as CSSProperties
            }
        >
            <div
                className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-[var(--gradient-opacity)] motion-reduce:hidden"
                style={{
                    background:
                        'radial-gradient(var(--gradient-size) circle at var(--mouse-x, 50%) var(--mouse-y, 50%), var(--gradient-color), transparent 70%)',
                }}
                aria-hidden="true"
            />
            <div className="relative z-10">{children}</div>
        </div>
    );
}
