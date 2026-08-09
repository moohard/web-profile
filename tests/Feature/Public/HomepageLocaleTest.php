<?php

declare(strict_types=1);

use App\Models\Language;
use App\Models\SettingTranslation;
use App\Support\PublicLayoutProps;
use App\Support\SettingTranslationKeys;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Language::flushCache();
    Cache::flush();
    PublicLayoutProps::flushCache();
});

it('beranda bahasa Indonesia memakai terjemahan hero dari setting_translations', function () {
    $idLanguage = Language::idFor('id');

    SettingTranslation::updateOrCreate(
        ['key' => SettingTranslationKeys::HERO_HEADING, 'language_id' => $idLanguage],
        ['value' => 'Pengadilan Agama Penajam ID'],
    );
    SettingTranslation::updateOrCreate(
        ['key' => SettingTranslationKeys::HERO_SUBHEADING, 'language_id' => $idLanguage],
        ['value' => 'Subjudul beranda ID'],
    );

    setting_translated_flush_keys([SettingTranslationKeys::HERO_HEADING, SettingTranslationKeys::HERO_SUBHEADING]);
    PublicLayoutProps::flushCache();

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->where('region.hero.heading', 'Pengadilan Agama Penajam ID')
            ->where('region.hero.subheading', 'Subjudul beranda ID')
            ->where('locale', 'id')
            ->has('ui.stats.perkara_masuk')
        );
});

it('beranda bahasa Inggris memakai terjemahan hero EN', function () {
    $enLanguage = Language::idFor('en');

    SettingTranslation::updateOrCreate(
        ['key' => SettingTranslationKeys::HERO_HEADING, 'language_id' => $enLanguage],
        ['value' => 'Penajam Religious Court EN'],
    );
    SettingTranslation::updateOrCreate(
        ['key' => SettingTranslationKeys::HERO_SUBHEADING, 'language_id' => $enLanguage],
        ['value' => 'English homepage subheading'],
    );

    setting_translated_flush_keys([SettingTranslationKeys::HERO_HEADING, SettingTranslationKeys::HERO_SUBHEADING]);
    PublicLayoutProps::flushCache();

    $this->get('/en')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->where('locale', 'en')
            ->where('region.hero.heading', 'Penajam Religious Court EN')
            ->where('region.hero.subheading', 'English homepage subheading')
            ->where('ui.hero.default_heading', 'Penajam Religious Court')
        );
});

it('layout publik menyertakan footer CTA dari setting_translations', function () {
    $idLanguage = Language::idFor('id');

    SettingTranslation::updateOrCreate(
        ['key' => SettingTranslationKeys::FOOTER_CTA_TITLE, 'language_id' => $idLanguage],
        ['value' => 'Ajukan perkara secara elektronik.'],
    );

    setting_translated_flush_keys([SettingTranslationKeys::FOOTER_CTA_TITLE]);
    PublicLayoutProps::flushCache();

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('footer.cta.title', 'Ajukan perkara secara elektronik.')
        );
});
