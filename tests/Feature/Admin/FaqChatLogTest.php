<?php

use App\Enums\AiTask;
use App\Enums\UserRole;
use App\Models\AiConfig;
use App\Models\FaqChatMessage;
use App\Models\User;
use App\Services\Ai\Tasks\FaqAnswerTask;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed();
});

it('menyimpan pertanyaan dan jawaban chatbot ke database', function () {
    AiConfig::updateOrCreate(
        ['task' => AiTask::FaqAnswer],
        ['base_url' => 'https://example.test/llm', 'model' => 'test-model', 'api_key' => 'test-key', 'enabled' => true],
    );

    $this->mock(FaqAnswerTask::class, function ($mock) {
        $mock->shouldReceive('answer')->once()->andReturn('Jawaban tersimpan.');
    });

    $this->postJson('/faq-chat', ['message' => 'Berapa biaya perkara?', 'session_id' => 'sesi-log-1'])
        ->assertOk();

    $row = FaqChatMessage::first();

    expect($row)->not->toBeNull()
        ->and($row->session_id)->toBe('sesi-log-1')
        ->and($row->question)->toBe('Berapa biaya perkara?')
        ->and($row->answer)->toBe('Jawaban tersimpan.')
        ->and($row->failed)->toBeFalse();
});

it('menandai failed saat provider melempar exception', function () {
    AiConfig::updateOrCreate(
        ['task' => AiTask::FaqAnswer],
        ['base_url' => 'https://example.test/llm', 'model' => 'test-model', 'api_key' => 'test-key', 'enabled' => true],
    );

    $this->mock(FaqAnswerTask::class, function ($mock) {
        $mock->shouldReceive('answer')->once()->andThrow(new RuntimeException('down'));
    });

    $this->postJson('/faq-chat', ['message' => 'Halo', 'session_id' => 'sesi-log-2'])
        ->assertOk();

    expect(FaqChatMessage::first()->failed)->toBeTrue();
});

it('halaman riwayat menampilkan statistik dan pertanyaan sering diajukan', function () {
    foreach (['Berapa biaya cerai?', 'berapa biaya cerai?', 'Jam layanan?'] as $index => $question) {
        FaqChatMessage::create([
            'session_id' => 'sesi-'.$index,
            'question' => $question,
            'answer' => 'Jawaban',
            'failed' => false,
        ]);
    }

    $admin = User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();

    $this->actingAs($admin)
        ->get('/admin/faq-chats')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/faq-chats/index')
            ->where('stats.total', 3)
            ->where('stats.sessions', 3)
            ->where('topQuestions.0.total', 2)
            ->has('messages.data', 3)
            ->etc()
        );
});

it('filter per sesi bekerja', function () {
    FaqChatMessage::create(['session_id' => 'sesi-a', 'question' => 'A?', 'answer' => 'A.', 'failed' => false]);
    FaqChatMessage::create(['session_id' => 'sesi-b', 'question' => 'B?', 'answer' => 'B.', 'failed' => false]);

    $admin = User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();

    $this->actingAs($admin)
        ->get('/admin/faq-chats?session=sesi-a')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('messages.data', 1)
            ->where('messages.data.0.session_id', 'sesi-a')
            ->etc()
        );
});

it('halaman riwayat ditolak untuk Author', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $this->actingAs($author)
        ->get('/admin/faq-chats')
        ->assertForbidden();
});
