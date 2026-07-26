<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\FaqChatMessage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportController extends Controller
{
    public function faqChats(Request $request): StreamedResponse
    {
        $month = $this->month($request);

        $query = FaqChatMessage::query()->oldest('id');
        $this->applyMonth($query, $month);

        return $this->csv(
            'riwayat-chatbot'.($month !== null ? "-{$month}" : '').'.csv',
            ['Waktu', 'Sesi', 'Pertanyaan', 'Jawaban', 'Status'],
            $query->lazy()->map(fn (FaqChatMessage $row): array => [
                $row->created_at?->timezone(config('app.timezone'))->format('d-m-Y H:i'),
                $row->session_id,
                $row->question,
                $row->answer,
                $row->failed ? 'Gagal' : 'Terjawab',
            ]),
        );
    }

    public function contactMessages(Request $request): StreamedResponse
    {
        $month = $this->month($request);

        $query = ContactMessage::query()->oldest('id');
        $this->applyMonth($query, $month);

        return $this->csv(
            'pesan-kontak'.($month !== null ? "-{$month}" : '').'.csv',
            ['Waktu', 'Nama', 'Email', 'Telepon', 'Subjek', 'Pesan', 'Status'],
            $query->lazy()->map(fn (ContactMessage $row): array => [
                $row->created_at?->timezone(config('app.timezone'))->format('d-m-Y H:i'),
                $row->name,
                $row->email,
                $row->phone ?? '',
                $row->subject ?? '',
                $row->message,
                $row->status->value,
            ]),
        );
    }

    private function month(Request $request): ?string
    {
        $validated = $request->validate([
            'month' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}$/'],
        ]);

        return $validated['month'] ?? null;
    }

    private function applyMonth(Builder $query, ?string $month): void
    {
        if ($month === null) {
            return;
        }

        $start = Carbon::createFromFormat('Y-m', $month)->startOfMonth();

        $query->whereBetween('created_at', [$start, $start->copy()->endOfMonth()]);
    }

    /**
     * CSV streaming Excel-friendly: BOM UTF-8 + delimiter titik koma.
     *
     * @param  list<string>  $headers
     * @param  iterable<int, array<int, ?string>>  $rows
     */
    private function csv(string $filename, array $headers, iterable $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($headers, $rows): void {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers, ';');

            foreach ($rows as $row) {
                fputcsv($out, $row, ';');
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
