<?php

declare(strict_types=1);

namespace App\Enums;

enum WidgetType: string
{
    case Html = 'HtmlWidget';
    case Menu = 'MenuWidget';
    case LatestPosts = 'LatestPostsWidget';
    case ContactInfo = 'ContactInfoWidget';
    case SocialLinks = 'SocialLinksWidget';

    public function label(): string
    {
        return match ($this) {
            self::Html => 'HTML bebas',
            self::Menu => 'Menu navigasi',
            self::LatestPosts => 'Konten terbaru',
            self::ContactInfo => 'Info kontak',
            self::SocialLinks => 'Media sosial',
        };
    }

    /** Apakah tipe ini memakai field konten HTML per bahasa. */
    public function usesHtmlContent(): bool
    {
        return $this === self::Html;
    }
}
