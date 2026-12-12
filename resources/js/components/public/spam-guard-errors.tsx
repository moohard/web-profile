import { AlertCircle } from 'lucide-react';

/** Banner error non-field untuk penolakan SpamGuard (honeypot/time-trap/Turnstile). */
export function SpamGuardErrors({
    errors,
    testId = 'spam-guard-error',
}: {
    errors: Record<string, string | undefined>;
    testId?: string;
}) {
    const message =
        errors.form_started_at ?? errors.website ?? errors.turnstile_token;

    if (!message) {
        return null;
    }

    return (
        <div
            role="alert"
            data-testid={testId}
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
            <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
            />
            <span>{message}</span>
        </div>
    );
}

export default SpamGuardErrors;
