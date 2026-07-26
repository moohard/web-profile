import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';

/**
 * Pembungkus satu kolom form: label, kontrol, dan pesan error.
 * `id` harus sama dengan atribut `id` kontrol di dalamnya agar label
 * tetap terasosiasi untuk pembaca layar.
 */
export function Field({
    children,
    label,
    id,
    error,
}: {
    children: ReactNode;
    label: string;
    id: string;
    error?: string;
}) {
    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{label}</Label>
            {children}
            <InputError message={error} />
        </div>
    );
}
