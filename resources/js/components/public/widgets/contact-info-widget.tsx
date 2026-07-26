import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { WidgetShell } from './widget-shell';

type ContactInfoData = {
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    service_hours?: { label: string; hours: string }[];
};

export function ContactInfoWidget({
    title,
    data,
}: {
    title?: string | null;
    data: ContactInfoData;
}) {
    const hasContent =
        data.address || data.phone || data.email || data.service_hours?.length;

    if (!hasContent) {
        return null;
    }

    return (
        <WidgetShell title={title} testId="widget-contact-info">
            <ul className="space-y-2.5 text-sm">
                {data.address && (
                    <li className="flex gap-2">
                        <MapPin className="mt-0.5 size-4 shrink-0 opacity-70" />
                        <span>{data.address}</span>
                    </li>
                )}
                {data.phone && (
                    <li className="flex gap-2">
                        <Phone className="mt-0.5 size-4 shrink-0 opacity-70" />
                        <a href={`tel:${data.phone}`}>{data.phone}</a>
                    </li>
                )}
                {data.email && (
                    <li className="flex gap-2">
                        <Mail className="mt-0.5 size-4 shrink-0 opacity-70" />
                        <a href={`mailto:${data.email}`}>{data.email}</a>
                    </li>
                )}
                {(data.service_hours ?? []).map((row) => (
                    <li key={row.label} className="flex gap-2">
                        <Clock className="mt-0.5 size-4 shrink-0 opacity-70" />
                        <span>
                            {row.label}: {row.hours}
                        </span>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    );
}
