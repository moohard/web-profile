<?php

use App\Enums\TestimonialStatus;
use App\Enums\UserRole;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Auth\Events\Login;
use Spatie\Activitylog\Models\Activity;

beforeEach(function () {
    $this->seed();
});

function auditAdmin(): User
{
    return User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();
}

it('mencatat create model dengan causer user login', function () {
    $admin = auditAdmin();
    $this->actingAs($admin);

    $testimonial = Testimonial::create([
        'author_name' => 'Uji Audit',
        'content' => 'Konten awal',
        'status' => TestimonialStatus::Pending,
    ]);

    $activity = Activity::query()
        ->where('subject_type', Testimonial::class)
        ->where('subject_id', $testimonial->id)
        ->where('event', 'created')
        ->first();

    expect($activity)->not->toBeNull()
        ->and($activity->causer_id)->toBe($admin->id)
        ->and($activity->attribute_changes['attributes']['author_name'])->toBe('Uji Audit');
});

it('mencatat update hanya atribut yang berubah (old dan new)', function () {
    $admin = auditAdmin();
    $this->actingAs($admin);

    $testimonial = Testimonial::create([
        'author_name' => 'Uji Audit',
        'content' => 'Konten awal',
        'status' => TestimonialStatus::Pending,
    ]);

    $testimonial->update(['content' => 'Konten baru']);

    $activity = Activity::query()
        ->where('subject_type', Testimonial::class)
        ->where('subject_id', $testimonial->id)
        ->where('event', 'updated')
        ->first();

    expect($activity)->not->toBeNull()
        ->and($activity->attribute_changes['old']['content'])->toBe('Konten awal')
        ->and($activity->attribute_changes['attributes']['content'])->toBe('Konten baru')
        ->and($activity->attribute_changes['attributes'])->not->toHaveKey('author_name');
});

it('mencatat event login pada log auth', function () {
    $admin = auditAdmin();

    event(new Login('web', $admin, false));

    $activity = Activity::query()
        ->where('log_name', 'auth')
        ->where('event', 'login')
        ->where('causer_id', $admin->id)
        ->first();

    expect($activity)->not->toBeNull();
});

it('tidak pernah mencatat atribut sensitif user (password)', function () {
    $admin = auditAdmin();
    $this->actingAs($admin);

    $user = User::factory()->create();
    $user->update(['password' => bcrypt('rahasia-baru'), 'name' => 'Nama Baru']);

    $activity = Activity::query()
        ->where('subject_type', User::class)
        ->where('subject_id', $user->id)
        ->where('event', 'updated')
        ->latest('id')
        ->first();

    expect($activity)->not->toBeNull()
        ->and($activity->attribute_changes['attributes'])->not->toHaveKey('password')
        ->and($activity->attribute_changes['attributes']['name'])->toBe('Nama Baru');
});

it('halaman log aktivitas bisa diakses Admin', function () {
    $this->actingAs(auditAdmin())
        ->get('/admin/activity-log')
        ->assertOk();
});

it('halaman log aktivitas ditolak untuk Editor', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $this->actingAs($editor)
        ->get('/admin/activity-log')
        ->assertForbidden();
});

it('filter event dan subject bekerja', function () {
    $admin = auditAdmin();
    $this->actingAs($admin);

    $testimonial = Testimonial::create([
        'author_name' => 'Filter Uji',
        'content' => 'Isi',
        'status' => TestimonialStatus::Pending,
    ]);
    $testimonial->update(['content' => 'Isi baru']);

    $response = $this->get('/admin/activity-log?event=updated&subject='.urlencode(Testimonial::class));

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/activity-log/index')
            ->where('activities.data', function ($rows) {
                return collect($rows)->every(
                    fn ($row) => $row['event'] === 'updated' && $row['subject_type'] === 'Testimonial',
                );
            })
            ->etc()
        );
});
