import type { InertiaFormProps } from '@inertiajs/react';

/** Satu baris jadwal pelayanan pada repeater Portal beranda. */
export type ServiceHourRow = {
    label: string;
    hours: string;
    note: string | null;
    closed?: boolean;
};

/** Teks eyebrow/judul/subjudul untuk satu section beranda. */
export type SectionTextRow = {
    key: string;
    eyebrow: string | null;
    title: string | null;
    subtitle: string | null;
};

/** Props `site` dari App\Http\Controllers\Admin\SettingsController::index. */
export type SiteSettings = {
    site_name: string;
    logo_path: string | null;
    favicon_path: string | null;
    address: string | null;
    phone: string;
    email: string | null;
    social_links: Record<string, string>;
    maps_embed: string | null;
    contact_notification_email: string | null;
    hero_enabled: boolean;
    hero_media_type: 'image' | 'video';
    hero_media_path: string | null;
    hero_cta_link: string | null;
    stats_perkara_masuk: number;
    stats_perkara_putus: number;
    stats_sidang_hari_ini: number;
    stats_kunjungan: number;

    survey_skm: number;
    survey_spak: number;
    survey_spkp: number;
    survey_respondents: number;
    survey_period: string | null;
    survey_url: string | null;
    direktori_putusan_url: string | null;
    ecourt_url: string | null;

    retention_contact_months: number;
    retention_rating_months: number;
};

/** Props `seo` dari SettingsController::index. */
export type SeoSettings = {
    default_meta_title: string | null;
    default_meta_description: string | null;
    og_default_image_path: string | null;
    default_og_type: 'website' | 'article' | 'profile';
};

/** Props `whatsapp` dari SettingsController::index. */
export type WhatsappSettings = {
    number: string;
    enabled: boolean;
    default_message: string;
};

/** Satu entri props `footerText` — teks footer per bahasa. */
export type FooterText = {
    language_id: number;
    value: string;
};

/**
 * Bentuk data useForm halaman pengaturan. Berbeda dari props masuk:
 * `footer_text` dipetakan menjadi Record per language_id agar mudah diedit,
 * lalu dikembalikan ke bentuk list oleh `form.transform` saat submit.
 */
export type SiteSettingsForm = SiteSettings &
    HomepageTranslations &
    SeoSettings & {
        footer_text: Record<number, string>;
        whatsapp_number: string;
        whatsapp_enabled: boolean;
        whatsapp_default_message: string;
    };

/**
 * Kontrak form yang dioper ke setiap card pengaturan. Halaman memakai
 * overload `useForm(data)` sehingga nilai baliknya `InertiaFormProps`,
 * bukan varian precognitive.
 */
export type SettingsFormApi = InertiaFormProps<SiteSettingsForm>;


export type LocaleScalarMap = Record<number, string>;
export type LocaleMarqueeMap = Record<number, string[]>;
export type LocaleServiceHoursMap = Record<number, ServiceHourRow[]>;
export type LocaleSectionTextsMap = Record<number, SectionTextRow[]>;

export type HomepageTranslations = {
    hero_heading: LocaleScalarMap;
    hero_subheading: LocaleScalarMap;
    hero_cta_text: LocaleScalarMap;
    announcement_ticker: LocaleScalarMap;
    service_hours: LocaleServiceHoursMap;
    service_hours_note: LocaleScalarMap;
    marquee_items: LocaleMarqueeMap;
    homepage_section_texts: LocaleSectionTextsMap;
    direktori_putusan_title: LocaleScalarMap;
    direktori_putusan_description: LocaleScalarMap;
    direktori_putusan_cta: LocaleScalarMap;
    footer_cta_eyebrow: LocaleScalarMap;
    footer_cta_title: LocaleScalarMap;
    footer_cta_subtitle: LocaleScalarMap;
    footer_cta_ecourt: LocaleScalarMap;
    footer_cta_complaint: LocaleScalarMap;
};
