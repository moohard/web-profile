<?php

use App\Models\ContactMessage;
use App\Models\Rating;
use App\Models\RatingCriterion;
use App\Models\RatingScore;
use App\Models\User;
use App\Settings\SiteSettings;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->seed();
});

function retentionSettings(int $contactMonths, int $ratingMonths): void
{
    $settings = app(SiteSettings::class);
    $settings->retention_contact_months = $contactMonths;
    $settings->retention_rating_months = $ratingMonths;
    $settings->save();
}

it('menghapus pesan kontak dan penilaian yang melewati masa retensi', function () {
    retentionSettings(6, 6);

    $old = ContactMessage::create(['name' => 'Lama', 'email' => 'lama@test.id', 'message' => 'Halo']);
    $old->forceFill(['created_at' => now()->subMonths(7)])->save();
    $fresh = ContactMessage::create(['name' => 'Baru', 'email' => 'baru@test.id', 'message' => 'Halo']);

    $criterion = RatingCriterion::create(['is_active' => true, 'sort_order' => 1]);
    $oldRating = Rating::create(['comment' => 'lama', 'visitor_hash' => 'hash-lama']);
    $oldRating->forceFill(['created_at' => now()->subMonths(7)])->save();
    RatingScore::create(['rating_id' => $oldRating->id, 'criterion_id' => $criterion->id, 'score' => 4]);
    $freshRating = Rating::create(['comment' => 'baru', 'visitor_hash' => 'hash-baru']);

    $this->artisan('retention:prune')->assertSuccessful();

    expect(ContactMessage::find($old->id))->toBeNull()
        ->and(ContactMessage::find($fresh->id))->not->toBeNull()
        ->and(Rating::find($oldRating->id))->toBeNull()
        ->and(Rating::find($freshRating->id))->not->toBeNull()
        ->and(RatingScore::where('rating_id', $oldRating->id)->count())->toBe(0);
});

it('tidak menghapus apa pun saat retensi 0 (nonaktif)', function () {
    retentionSettings(0, 0);

    $old = ContactMessage::create(['name' => 'Lama', 'email' => 'lama@test.id', 'message' => 'Halo']);
    $old->forceFill(['created_at' => now()->subYears(3)])->save();

    $this->artisan('retention:prune')->assertSuccessful();

    expect(ContactMessage::find($old->id))->not->toBeNull();
});

it('membersihkan hash pengunjung hari sebelumnya tapi mempertahankan agregat', function () {
    DB::table('visit_daily_stats')->insert([
        ['date' => now()->subDay()->toDateString(), 'views' => 10, 'visitors' => 4],
        ['date' => now()->toDateString(), 'views' => 3, 'visitors' => 2],
    ]);
    DB::table('visit_daily_visitors')->insert([
        ['date' => now()->subDay()->toDateString(), 'visitor_hash' => 'a'],
        ['date' => now()->toDateString(), 'visitor_hash' => 'b'],
    ]);

    $this->artisan('retention:prune')->assertSuccessful();

    expect(DB::table('visit_daily_visitors')->where('date', now()->subDay()->toDateString())->count())->toBe(0)
        ->and(DB::table('visit_daily_visitors')->where('date', now()->toDateString())->count())->toBe(1)
        ->and((int) DB::table('visit_daily_stats')->where('date', now()->subDay()->toDateString())->value('views'))->toBe(10);
});

it('jadwal retention:prune terdaftar di scheduler', function () {
    $events = collect(app(Schedule::class)->events())
        ->map(fn ($event) => $event->command)
        ->filter();

    expect($events->contains(fn (string $command): bool => str_contains($command, 'retention:prune')))->toBeTrue();
});

it('admin bisa menyimpan pengaturan retensi lewat halaman Pengaturan', function () {
    $admin = User::where('email', config('admin.email'))->firstOrFail();

    $payload = $this->actingAs($admin)->get('/admin/settings')->viewData('page')['props'];

    $this->actingAs($admin)
        ->put('/admin/settings', array_merge(
            $payload['site'],
            $payload['seo'],
            [
                'footer_text' => $payload['footerText'],
                'whatsapp_number' => $payload['whatsapp']['number'],
                'whatsapp_enabled' => $payload['whatsapp']['enabled'],
                'whatsapp_default_message' => $payload['whatsapp']['default_message'],
                'retention_contact_months' => 12,
                'retention_rating_months' => 24,
            ],
        ))
        ->assertRedirect();

    $settings = app(SiteSettings::class);
    $settings->refresh();

    expect($settings->retention_contact_months)->toBe(12)
        ->and($settings->retention_rating_months)->toBe(24);
});
