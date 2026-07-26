import { ContactInfoWidget } from './widgets/contact-info-widget';
import { HtmlWidget } from './widgets/html-widget';
import { LatestPostsWidget } from './widgets/latest-posts-widget';
import { MenuWidget } from './widgets/menu-widget';
import { SocialLinksWidget } from './widgets/social-links-widget';

export type WidgetItem = {
    type: string;
    config?: Record<string, unknown> | null;
    data?: Record<string, unknown> | null;
    title?: string | null;
    content?: string | null;
};

type MenuData = { items?: { label: string; url: string }[] };
type LatestPostsData = {
    posts?: { title: string; url: string; published_at: string | null }[];
};
type ContactData = {
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    service_hours?: { label: string; hours: string }[];
};
type SocialData = { links?: Record<string, string> };

/**
 * Dispatch widget ke komponen React berdasarkan type.
 * Data siap-render (menu, konten terbaru, kontak, sosial) disiapkan backend
 * pada key `data` supaya komponen tetap presentational.
 */
export function WidgetRenderer({ widget }: { widget: WidgetItem }) {
    const raw = widget.data ?? {};

    switch (widget.type) {
        case 'HtmlWidget':
            return <HtmlWidget title={widget.title} content={widget.content} />;
        case 'MenuWidget':
            return (
                <MenuWidget
                    title={widget.title}
                    items={(raw as MenuData).items ?? []}
                />
            );
        case 'LatestPostsWidget':
            return (
                <LatestPostsWidget
                    title={widget.title}
                    posts={(raw as LatestPostsData).posts ?? []}
                />
            );
        case 'ContactInfoWidget':
            return (
                <ContactInfoWidget
                    title={widget.title}
                    data={raw as ContactData}
                />
            );
        case 'SocialLinksWidget':
            return (
                <SocialLinksWidget
                    title={widget.title}
                    links={(raw as SocialData).links ?? {}}
                />
            );
        default:
            return null;
    }
}
