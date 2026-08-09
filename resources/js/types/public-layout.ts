import type { PublicUiStrings } from './public-ui-strings';

export type PublicLayoutProps = {
    whatsapp: {
        number: string | null;
        enabled: boolean;
        default_message: string | null;
    };
    footer: {
        text: string | null;
        address: string | null;
        phone: string;
        email: string | null;
        social_links: Record<string, string>;
        maps_embed?: string | null;
        service_hours?: { label: string; hours: string }[];
        cta?: {
            eyebrow?: string | null;
            title?: string | null;
            subtitle?: string | null;
            ecourt?: string | null;
            complaint?: string | null;
        };
    };
    rating: {
        totalRespondents: number;
        criteria: {
            id: number;
            name: string;
            average: number;
            total: number;
        }[];
    };
    ui?: PublicUiStrings;
};
