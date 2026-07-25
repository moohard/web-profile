import { useId } from 'react';
import { cn } from '@/lib/utils';

export type AnimatedGridPatternProps = {
    className?: string;
    width?: number;
    height?: number;
    numSquares?: number;
    maxOpacity?: number;
};

/**
 * Pola grid SVG dekoratif (setara Magic UI AnimatedGridPattern, versi ringan).
 */
export function AnimatedGridPattern({
    className,
    width = 40,
    height = 40,
    numSquares = 24,
    maxOpacity = 0.12,
}: AnimatedGridPatternProps) {
    const id = useId();

    const squares = Array.from({ length: numSquares }, (_, i) => ({
        x: (i * 7) % 12,
        y: (i * 5) % 8,
        delay: (i % 8) * 0.4,
    }));

    return (
        <svg
            aria-hidden="true"
            className={cn(
                'pointer-events-none absolute inset-0 h-full w-full fill-primary/10 stroke-primary/15 motion-reduce:animate-none',
                className,
            )}
        >
            <defs>
                <pattern
                    id={id}
                    width={width}
                    height={height}
                    patternUnits="userSpaceOnUse"
                >
                    <path
                        d={`M.5 ${height}V.5H${width}`}
                        fill="none"
                        strokeWidth="0.5"
                    />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
            {squares.map((square, index) => (
                <rect
                    key={index}
                    width={width - 2}
                    height={height - 2}
                    x={square.x * width + 1}
                    y={square.y * height + 1}
                    fill="currentColor"
                    className="animate-pulse text-primary"
                    style={{
                        opacity: maxOpacity,
                        animationDelay: `${square.delay}s`,
                    }}
                />
            ))}
        </svg>
    );
}
