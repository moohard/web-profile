<?php

declare(strict_types=1);

use App\Models\HomepageLink;
use App\Models\Language;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Language::flushCache();
});

function homepageLinkAdmin(): User
{
    return User::where('email', config('admin.email'))->firstOrFail();
}

it('admin dapat menyimpan homepage link dengan terjemahan per bahasa', function () {
    $idLanguage = Language::idFor('id');
    $enLanguage = Language::idFor('en');

    $this->actingAs(homepageLinkAdmin())
        ->post('/admin/homepage-links', [
            'group' => 'quick_access',
            'url' => '/layanan',
            'icon' => 'FileText',
            'badge' => '',
            'accent' => 'green',
            'tier' => 'primary',
            'is_external' => false,
            'is_active' => true,
            'sort_order' => 1,
            'translations' => [
                [
                    'language_id' => $idLanguage,
                    'title' => 'Cek Perkara ID',
                    'description' => 'Deskripsi ID',
                    'cta_label' => 'Buka ID',
                ],
                [
                    'language_id' => $enLanguage,
                    'title' => 'Check Case EN',
                    'description' => 'Description EN',
                    'cta_label' => 'Open EN',
                ],
            ],
        ])
        ->assertRedirect('/admin/homepage-links');

    $link = HomepageLink::query()->where('url', '/layanan')->firstOrFail();

    expect($link->title)->toBe('Cek Perkara ID')
        ->and($link->translations()->where('language_id', $idLanguage)->value('title'))->toBe('Cek Perkara ID')
        ->and($link->translations()->where('language_id', $enLanguage)->value('title'))->toBe('Check Case EN')
        ->and($link->translations()->where('language_id', $enLanguage)->value('cta_label'))->toBe('Open EN');
});
