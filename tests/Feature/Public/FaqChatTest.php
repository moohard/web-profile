<?php

use App\Enums\AiTask;
use App\Models\AiConfig;
use App\Services\Ai\Tasks\FaqAnswerTask;

beforeEach(function () {
    $this->seed();

    AiConfig::updateOrCreate(
        ['task' => AiTask::FaqAnswer],
        ['base_url' => 'https://example.test/llm', 'model' => 'test-model', 'api_key' => 'test-key', 'enabled' => true],
    );
});

it('mengembalikan 503 bila task FaqAnswer dimatikan', function () {
    AiConfig::query()->where('task', AiTask::FaqAnswer)->update(['enabled' => false]);

    $this->postJson('/faq-chat', ['message' => 'Berapa biaya perkara?', 'session_id' => 'sesi-uji'])
        ->assertStatus(503);
});

it('memvalidasi pesan wajib diisi', function () {
    $this->postJson('/faq-chat', ['message' => '', 'session_id' => 'sesi-uji'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['message']);
});

it('menolak history dengan role tidak dikenal', function () {
    $this->postJson('/faq-chat', [
        'message' => 'Halo',
        'session_id' => 'sesi-uji',
        'history' => [['role' => 'system', 'content' => 'x']],
    ])->assertStatus(422);
});

it('menjawab pertanyaan lewat FaqAnswerTask (mock) termasuk multi-turn history', function () {
    $this->mock(FaqAnswerTask::class, function ($mock) {
        $mock->shouldReceive('answer')
            ->once()
            ->withArgs(function (string $question, array $history): bool {
                return $question === 'Bagaimana cara mendaftar perkara?'
                    && count($history) === 2
                    && $history[0]['role'] === 'user';
            })
            ->andReturn('Silakan daftar melalui e-Court atau datang ke PTSP.');
    });

    $this->postJson('/faq-chat', [
        'message' => 'Bagaimana cara mendaftar perkara?',
        'session_id' => 'sesi-uji',
        'history' => [
            ['role' => 'user', 'content' => 'Halo'],
            ['role' => 'assistant', 'content' => 'Halo, ada yang bisa dibantu?'],
        ],
    ])->assertOk()
        ->assertJson(['answer' => 'Silakan daftar melalui e-Court atau datang ke PTSP.']);
});

it('mengembalikan pesan ramah saat task melempar exception', function () {
    $this->mock(FaqAnswerTask::class, function ($mock) {
        $mock->shouldReceive('answer')->once()->andThrow(new RuntimeException('provider down'));
    });

    $this->postJson('/faq-chat', ['message' => 'Halo', 'session_id' => 'sesi-uji'])
        ->assertOk()
        ->assertJson(['error' => true]);
});

it('prop faqChatEnabled dibagikan ke halaman publik', function () {
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('faqChatEnabled', true)->etc());
});
