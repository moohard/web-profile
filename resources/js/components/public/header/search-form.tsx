import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function SearchForm({
    onDone,
    autoFocus,
    className,
}: {
    onDone?: () => void;
    autoFocus?: boolean;
    className?: string;
}) {
    const [term, setTerm] = useState('');

    return (
        <form
            role="search"
            className={cn('flex items-center gap-2', className)}
            onSubmit={(event) => {
                event.preventDefault();

                if (term.trim() === '') {
                    return;
                }

                router.get('/pencarian', { q: term.trim() });
                onDone?.();
            }}
        >
            <Input
                autoFocus={autoFocus}
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Cari layanan, berita, atau halaman…"
                aria-label="Kata kunci pencarian"
                data-testid="header-search-input"
                className="h-11 rounded-full border-[var(--hairline)] bg-card px-5 text-sm"
            />
            <Button
                type="submit"
                size="icon"
                data-testid="header-search-submit"
                className="size-11 shrink-0 rounded-full bg-[var(--brand-forest)] text-white hover:bg-[var(--brand-forest-deep)]"
                aria-label="Cari"
            >
                <Search className="size-4" />
            </Button>
        </form>
    );
}
