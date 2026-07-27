import { m, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

export type RevealDirection = 'up' | 'left' | 'right' | 'scale';

export type RevealProps = {
    children: ReactNode;
    delay?: number;
    y?: number;
    direction?: RevealDirection;
    className?: string;
};

const VARIANTS: Record<
    RevealDirection,
    { initial: Record<string, number>; animate: Record<string, number> }
> = {
    up: { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 } },
    left: { initial: { opacity: 0, x: -28 }, animate: { opacity: 1, x: 0 } },
    right: { initial: { opacity: 0, x: 28 }, animate: { opacity: 1, x: 0 } },
    scale: {
        initial: { opacity: 0, scale: 0.94, y: 14 },
        animate: { opacity: 1, scale: 1, y: 0 },
    },
};

/**
 * Pembungkus animasi masuk saat elemen terlihat (hormati prefers-reduced-motion).
 * `direction` memberi variasi gerakan antar section (default tetap 'up').
 */
export function Reveal({
    children,
    delay = 0,
    y,
    direction = 'up',
    className,
}: RevealProps) {
    const reduce = useReducedMotion();

    if (reduce) {
        return <div className={className}>{children}</div>;
    }

    const variant = VARIANTS[direction];
    const initial =
        direction === 'up' && y !== undefined
            ? { opacity: 0, y }
            : variant.initial;

    return (
        <m.div
            className={className}
            initial={initial}
            whileInView={variant.animate}
            viewport={{ once: true, margin: '-80px' }}
            transition={{
                duration: 0.55,
                delay,
                ease: [0.22, 1, 0.36, 1],
            }}
        >
            {children}
        </m.div>
    );
}

export default Reveal;
