import { usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

declare global {
    interface Window {
        turnstile?: {
            render: (
                element: HTMLElement,
                options: {
                    sitekey: string;
                    callback: (token: string) => void;
                    'expired-callback'?: () => void;
                },
            ) => string;
            remove: (id: string) => void;
        };
    }
}

const SCRIPT_SRC =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/**
 * Field anti-spam bersama semua form publik:
 * - honeypot `website` (tersembunyi, wajib kosong)
 * - time-trap `form_started_at` (diisi form saat mount)
 * - Cloudflare Turnstile (hanya tampil bila site key dikonfigurasi)
 */
export function SpamGuardFields({
    website,
    onWebsiteChange,
    onTokenChange,
    onStartedAt,
    idPrefix = 'form',
}: {
    website: string;
    onWebsiteChange: (value: string) => void;
    onTokenChange: (value: string) => void;
    onStartedAt?: (value: number) => void;
    idPrefix?: string;
}) {
    const { turnstileSiteKey } = usePage().props as unknown as {
        turnstileSiteKey?: string | null;
    };
    const container = useRef<HTMLDivElement | null>(null);
    const startedRef = useRef(false);

    useEffect(() => {
        if (startedRef.current || !onStartedAt) {
            return;
        }

        startedRef.current = true;
        onStartedAt(Date.now());
    }, [onStartedAt]);

    useEffect(() => {
        if (!turnstileSiteKey || !container.current) {
            return;
        }

        const element = container.current;

        function render() {
            if (!window.turnstile || !turnstileSiteKey) {
                return;
            }

            window.turnstile.render(element, {
                sitekey: turnstileSiteKey,
                callback: (token: string) => onTokenChange(token),
                'expired-callback': () => onTokenChange(''),
            });
        }

        if (window.turnstile) {
            render();

            return;
        }

        const existing = document.querySelector<HTMLScriptElement>(
            `script[src="${SCRIPT_SRC}"]`,
        );

        if (existing) {
            existing.addEventListener('load', render);

            return () => existing.removeEventListener('load', render);
        }

        const script = document.createElement('script');
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.addEventListener('load', render);
        document.head.appendChild(script);

        return () => script.removeEventListener('load', render);
    }, [turnstileSiteKey, onTokenChange]);

    return (
        <>
            <div className="hidden" aria-hidden="true">
                <Label htmlFor={`${idPrefix}-website`}>Website</Label>
                <Input
                    id={`${idPrefix}-website`}
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(event) => onWebsiteChange(event.target.value)}
                />
            </div>
            {turnstileSiteKey && (
                <div ref={container} data-testid={`${idPrefix}-turnstile`} />
            )}
        </>
    );
}

export default SpamGuardFields;
