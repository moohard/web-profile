<?php

declare(strict_types=1);

use App\Models\ContactMessage;
use App\Models\Rating;
use App\Models\RatingCriterion;
use App\Models\Testimonial;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
    RateLimiter::clear(md5('contact-submit127.0.0.1'));
    RateLimiter::clear(md5('testimonial-submit127.0.0.1'));
});

it('menolak pesan kontak yang dikirim kurang dari 3 detik (time-trap)', function (): void {
    Mail::fake();

    $this->from('/kontak')
        ->post('/kontak', [
            'name' => 'Bot Cepat',
            'email' => 'bot@example.test',
            'message' => 'Spam otomatis.',
            'website' => '',
            'form_started_at' => (int) (microtime(true) * 1000),
        ])
        ->assertRedirect('/kontak')
        ->assertSessionHasErrors('form_started_at');

    expect(ContactMessage::query()->count())->toBe(0);
});

it('menerima pesan kontak bila jeda pengisian wajar', function (): void {
    Mail::fake();

    $this->post('/kontak', [
        'name' => 'Warga Sabar',
        'email' => 'warga@example.test',
        'message' => 'Pertanyaan layanan.',
        'website' => '',
        'form_started_at' => (int) ((microtime(true) - 30) * 1000),
    ])->assertRedirect();

    expect(ContactMessage::query()->count())->toBe(1);
});

it('menolak testimoni saat honeypot terisi', function (): void {
    $this->from('/testimoni')
        ->post('/testimoni', [
            'author_name' => 'Bot',
            'content' => 'Spam testimoni.',
            'website' => 'https://spam.example.test',
        ])
        ->assertRedirect('/testimoni')
        ->assertSessionHasErrors('website');

    expect(Testimonial::query()->count())->toBe(0);
});

it('menolak penilaian yang dikirim terlalu cepat', function (): void {
    $criterionId = RatingCriterion::query()->value('id');

    $this->from('/')
        ->post('/rating', [
            'scores' => [['criterion_id' => $criterionId, 'score' => 5]],
            'website' => '',
            'form_started_at' => (int) (microtime(true) * 1000),
        ])
        ->assertRedirect('/')
        ->assertSessionHasErrors('form_started_at');

    expect(Rating::query()->count())->toBe(0);
});
