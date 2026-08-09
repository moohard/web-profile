<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Registry konstanta key SettingTranslation untuk konten homepage & footer.
 */
final class SettingTranslationKeys
{
    public const FOOTER_TEXT = 'site.footer_text';

    public const HERO_HEADING = 'site.hero_heading';

    public const HERO_SUBHEADING = 'site.hero_subheading';

    public const HERO_CTA_TEXT = 'site.hero_cta_text';

    public const HOMEPAGE_SECTION_TEXTS = 'site.homepage_section_texts';

    public const MARQUEE_ITEMS = 'site.marquee_items';

    public const ANNOUNCEMENT_TICKER = 'site.announcement_ticker';

    public const SERVICE_HOURS = 'site.service_hours';

    public const SERVICE_HOURS_NOTE = 'site.service_hours_note';

    public const HOME_SEO_TITLE = 'site.home_seo_title';

    public const DIREKTORI_PUTUSAN_TITLE = 'site.direktori_putusan_title';

    public const DIREKTORI_PUTUSAN_DESCRIPTION = 'site.direktori_putusan_description';

    public const DIREKTORI_PUTUSAN_CTA = 'site.direktori_putusan_cta';

    public const FOOTER_CTA_EYEBROW = 'site.footer_cta_eyebrow';

    public const FOOTER_CTA_TITLE = 'site.footer_cta_title';

    public const FOOTER_CTA_SUBTITLE = 'site.footer_cta_subtitle';

    public const FOOTER_CTA_ECOURT = 'site.footer_cta_ecourt';

    public const FOOTER_CTA_COMPLAINT = 'site.footer_cta_complaint';

    /** @var list<string> */
    public const HOMEPAGE_KEYS = [
        self::HERO_HEADING,
        self::HERO_SUBHEADING,
        self::HERO_CTA_TEXT,
        self::HOMEPAGE_SECTION_TEXTS,
        self::MARQUEE_ITEMS,
        self::ANNOUNCEMENT_TICKER,
        self::SERVICE_HOURS,
        self::SERVICE_HOURS_NOTE,
        self::HOME_SEO_TITLE,
        self::DIREKTORI_PUTUSAN_TITLE,
        self::DIREKTORI_PUTUSAN_DESCRIPTION,
        self::DIREKTORI_PUTUSAN_CTA,
        self::FOOTER_CTA_EYEBROW,
        self::FOOTER_CTA_TITLE,
        self::FOOTER_CTA_SUBTITLE,
        self::FOOTER_CTA_ECOURT,
        self::FOOTER_CTA_COMPLAINT,
    ];

    /** @var list<string> */
    public const ALL = [
        self::FOOTER_TEXT,
        ...self::HOMEPAGE_KEYS,
    ];
}
