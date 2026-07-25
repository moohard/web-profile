import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export type BorderBeamProps = {
    className?: string;
    size?: number;
    duration?: number;
    borderWidth?: number;
    colorFrom?: string;
    colorTo?: string;
    delay?: number;
};

/**
 * Beam animasi di border container (setara Magic UI BorderBeam).
 */
export function BorderBeam({
    className,
    size = 80,
    duration = 8,
    borderWidth = 1.5,
    colorFrom = 'var(--color-accent-gold)',
    colorTo = 'var(--color-accent-green)',
    delay = 0,
}: BorderBeamProps) {
    return (
        <div
            className={cn(
                'pointer-events-none absolute inset-0 rounded-[inherit] motion-reduce:hidden',
                className,
            )}
            style={
                {
                    border: `${borderWidth}px solid transparent`,
                    mask: 'linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)',
                    maskComposite: 'exclude',
                    WebkitMaskComposite: 'xor',
                } as CSSProperties
            }
            aria-hidden="true"
        >
            <div
                className="absolute aspect-square animate-[border-beam_var(--duration)_linear_infinite]"
                style={
                    {
                        width: size,
                        offsetPath: `rect(0 auto auto 0 round ${size}px)`,
                        background: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`,
                        ['--duration' as string]: `${duration}s`,
                        animationDelay: `${delay}s`,
                    } as CSSProperties
                }
            />
        </div>
    );
}
