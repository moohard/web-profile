<?php

declare(strict_types=1);

use App\Models\Award;
use App\Models\ContentType;
use App\Models\Innovation;
use App\Models\IntegrityZone;

test('database seeder creates the required homepage content records', function () {
    $this->seed();

    $this->assertDatabaseCount('awards', 4);
    $this->assertDatabaseCount('integrity_zones', 6);
    $this->assertDatabaseCount('innovations', 6);
    expect(ContentType::query()->where('slug', 'agenda')->exists())->toBeTrue();
});

test('homepage content factories create valid records', function () {
    $award = Award::factory()->create();
    $innovation = Innovation::factory()->create();
    $integrityZone = IntegrityZone::factory()->create();

    $this->assertDatabaseHas('awards', [
        'id' => $award->id,
        'title' => $award->title,
    ]);
    $this->assertDatabaseHas('innovations', [
        'id' => $innovation->id,
        'title' => $innovation->title,
    ]);
    $this->assertDatabaseHas('integrity_zones', [
        'id' => $integrityZone->id,
        'title' => $integrityZone->title,
    ]);
});
