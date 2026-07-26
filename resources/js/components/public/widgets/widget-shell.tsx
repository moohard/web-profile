import type { ReactNode } from 'react';

/**
 * Wrapper netral untuk widget non-HTML: judul sebagai eyebrow gold agar
 * terbaca baik di area terang (sidebar/konten) maupun gelap (footer).
 */
export function WidgetShell({
    title,
    testId,
    children,
}: {
    title?: string | null;
    testId: string;
    children: ReactNode;
}) {
    return (
        <div data-testid={testId}>
            {title && (
                <p className="text-[0.65rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                    {title}
                </p>
            )}
            <div className={title ? 'mt-3' : undefined}>{children}</div>
        </div>
    );
}
