<?php

use App\Enums\ContactStatus;
use App\Enums\UserRole;
use App\Models\ContactMessage;
use App\Models\FaqChatMessage;
use App\Models\User;

beforeEach(function () {
    $this->seed();
});

function exportAdmin(): User
{
    return User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();
}

it('mengekspor riwayat chatbot sebagai CSV dengan BOM dan delimiter titik koma', function () {
    FaqChatMessage::create([
        'session_id' => 'sesi-x',
        'question' => 'Berapa biaya perkara?',
        'answer' => 'Lihat halaman Biaya Perkara.',
        'failed' => false,
    ]);

    $response = $this->actingAs(exportAdmin())->get('/admin/faq-chats/export');

    $response->assertOk()
        ->assertHeader('content-type', 'text/csv; charset=UTF-8')
        ->assertDownload();

    $content = $response->streamedContent();

    expect(str_starts_with($content, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($content)->toContain('Waktu;Sesi;Pertanyaan;Jawaban;Status')
        ->and($content)->toContain('Berapa biaya perkara?')
        ->and($content)->toContain('Terjawab');
});

it('filter bulan hanya menyertakan baris pada bulan tersebut', function () {
    $inMonth = FaqChatMessage::create([
        'session_id' => 's1', 'question' => 'Dalam bulan?', 'answer' => 'Ya.', 'failed' => false,
    ]);
    $inMonth->forceFill(['created_at' => '2026-05-10 09:00:00'])->save();

    $outMonth = FaqChatMessage::create([
        'session_id' => 's2', 'question' => 'Luar bulan?', 'answer' => 'Ya.', 'failed' => false,
    ]);
    $outMonth->forceFill(['created_at' => '2026-06-02 09:00:00'])->save();

    $content = $this->actingAs(exportAdmin())
        ->get('/admin/faq-chats/export?month=2026-05')
        ->assertOk()
        ->streamedContent();

    expect($content)->toContain('Dalam bulan?')
        ->and($content)->not->toContain('Luar bulan?');
});

it('menolak format bulan tidak valid', function () {
    $this->actingAs(exportAdmin())
        ->get('/admin/faq-chats/export?month=Mei-2026')
        ->assertSessionHasErrors('month');
});

it('mengekspor pesan kontak sebagai CSV', function () {
    ContactMessage::create([
        'name' => 'Budi Santoso',
        'email' => 'budi@example.com',
        'phone' => '08123',
        'subject' => 'Tanya jadwal',
        'message' => 'Kapan sidang saya?',
        'status' => ContactStatus::New,
    ]);

    $content = $this->actingAs(exportAdmin())
        ->get('/admin/contact-messages/export')
        ->assertOk()
        ->assertDownload()
        ->streamedContent();

    expect($content)->toContain('Waktu;Nama;Email;Telepon;Subjek;Pesan;Status')
        ->and($content)->toContain('Budi Santoso')
        ->and($content)->toContain('Kapan sidang saya?');
});

it('route show pesan kontak tidak tertabrak route export', function () {
    $message = ContactMessage::create([
        'name' => 'Siti', 'email' => 'siti@example.com', 'message' => 'Halo', 'status' => ContactStatus::New,
    ]);

    $this->actingAs(exportAdmin())
        ->get('/admin/contact-messages/'.$message->id)
        ->assertOk();
});

it('ekspor ditolak untuk Author', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $this->actingAs($author)->get('/admin/faq-chats/export')->assertForbidden();
    $this->actingAs($author)->get('/admin/contact-messages/export')->assertForbidden();
});
