<?php

declare(strict_types=1);

use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed();
});

it('beranda mengirim props portal phase A dan B', function () {
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->has('siteName')
            ->has('announcementTicker')
            ->has('documents')
            ->has('liveInfo')
            ->has('serviceHours')
            ->has('agenda')
            ->has('survey')
            ->has('survey.skm')
            ->has('direktoriPutusanUrl')
            ->has('relatedLinks')
            ->has('stats.perkaraMasuk')
            ->has('awards')
            ->has('innovations')
            ->has('integrityZones')
            ->has('latestPosts')
        );
});
