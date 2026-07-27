import { usePage } from '@inertiajs/react';
import { lazy, Suspense } from 'react';

const Toaster = lazy(async () => {
    const module = await import('@/components/ui/sonner');

    return { default: module.Toaster };
});

export function PublicFlashToaster() {
    const flash = usePage().props.flash as { toast?: unknown } | undefined;

    if (!flash?.toast) {
        return null;
    }

    return (
        <Suspense fallback={null}>
            <Toaster />
        </Suspense>
    );
}
