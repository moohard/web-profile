<?php

declare(strict_types=1);

use App\Settings\SiteSettings;

beforeEach(function () {
    $this->seed();
});

it('menyediakan field portal homepage setelah migrasi settings', function () {
    app()->forgetInstance(SiteSettings::class);

    $site = app(SiteSettings::class);

    expect($site->announcement_ticker)->toBeString()->not->toBeEmpty()
        ->and($site->service_hours_json)->toBeString()->not->toBeEmpty()
        ->and(json_decode($site->service_hours_json, true))->toBeArray()->not->toBeEmpty()
        ->and($site->service_hours_note)->toBeString()
        ->and($site->survey_skm)->toBeFloat()
        ->and($site->survey_spak)->toBeFloat()
        ->and($site->survey_spkp)->toBeFloat()
        ->and($site->survey_respondents)->toBeInt()
        ->and($site->direktori_putusan_url)->toBeString()->toContain('putusan');
});
