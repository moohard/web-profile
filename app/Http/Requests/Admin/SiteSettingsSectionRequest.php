<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Rules\SafeMapsEmbed;
use App\Rules\SafeUrl;
use Illuminate\Foundation\Http\FormRequest;

class SiteSettingsSectionRequest extends FormRequest
{
    /** @var list<string> */
    public const SUPPORTED_SECTIONS = ['identity', 'contact', 'seo', 'system'];

    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        $section = (string) $this->route('section');

        return match ($section) {
            'identity', 'contact' => $user->can('settings.update') || $user->can('admin.access-system'),
            'seo', 'system' => $user->can('admin.access-system'),
            default => false,
        };
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $section = (string) $this->route('section');

        return match ($section) {
            'identity' => [
                'site_name' => ['required', 'string', 'max:255'],
                'logo_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
                'favicon_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
                'footer_text' => ['nullable', 'array'],
                'footer_text.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_text.*.value' => ['nullable', 'string', 'max:5000'],
            ],
            'contact' => [
                'address' => ['nullable', 'string', 'max:2000'],
                'phone' => ['nullable', 'string', 'max:255'],
                'email' => ['nullable', 'email', 'max:255'],
                'social_links' => ['nullable', 'array'],
                'social_links.*' => ['nullable', 'string', 'max:2048', new SafeUrl(allowRelative: false)],
                'maps_embed' => ['nullable', 'string', 'max:10000', new SafeMapsEmbed],
                'contact_notification_email' => ['nullable', 'email', 'max:255'],
                'whatsapp_number' => ['nullable', 'string', 'max:32'],
                'whatsapp_enabled' => ['required', 'boolean'],
                'whatsapp_default_message' => ['nullable', 'string', 'max:1000'],
                'ecourt_url' => [
                    'nullable',
                    'string',
                    'max:2048',
                    new SafeUrl(allowRelative: false, requireHttps: true),
                ],
                'footer_cta_eyebrow' => ['nullable', 'array'],
                'footer_cta_eyebrow.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_cta_eyebrow.*.value' => ['nullable', 'string', 'max:60'],
                'footer_cta_title' => ['nullable', 'array'],
                'footer_cta_title.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_cta_title.*.value' => ['nullable', 'string', 'max:300'],
                'footer_cta_subtitle' => ['nullable', 'array'],
                'footer_cta_subtitle.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_cta_subtitle.*.value' => ['nullable', 'string', 'max:300'],
                'footer_cta_ecourt' => ['nullable', 'array'],
                'footer_cta_ecourt.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_cta_ecourt.*.value' => ['nullable', 'string', 'max:80'],
                'footer_cta_complaint' => ['nullable', 'array'],
                'footer_cta_complaint.*.language_id' => ['required', 'integer', 'exists:languages,id', 'distinct'],
                'footer_cta_complaint.*.value' => ['nullable', 'string', 'max:80'],
            ],
            'seo' => [
                'default_meta_title' => ['nullable', 'string', 'max:255'],
                'default_meta_description' => ['nullable', 'string', 'max:1000'],
                'og_default_image_path' => ['nullable', 'string', 'max:2048', new SafeUrl],
                'default_og_type' => ['required', 'in:website,article,profile'],
            ],
            'system' => [
                'retention_contact_months' => ['required', 'integer', 'min:0', 'max:120'],
                'retention_rating_months' => ['required', 'integer', 'min:0', 'max:120'],
            ],
            default => abort(404),
        };
    }
}
