<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\FaqChatMessage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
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

    /**
     * Statistik kunjungan bulanan (bahan laporan keterbukaan informasi).
     */
    public function visits(Request $request): StreamedResponse
    {
        $user = $request->user();

        abort_unless(
            $user !== null && (
                $user->can('admin.access-system')
                || $user->can('admin.access-appearance')
                || $user->can('contact-messages.viewAny')
            ),
            403,
        );

        $rows = DB::table('visit_daily_stats')
            ->orderBy('date')
            ->get(['date', 'views', 'visitors']);

        $monthly = $rows
            ->groupBy(fn (object $row): string => substr((string) $row->date, 0, 7))
            ->map(function ($group, string $month): array {
                $monthStart = Carbon::createFromFormat('Y-m', $month);
                $monthStart->locale('id');

                return [
                    $month,
                    $monthStart->translatedFormat('F Y'),
                    (string) (int) $group->sum('visitors'),
                    (string) (int) $group->sum('views'),
                ];
            })
            ->sortKeys()
            ->values()
            ->all();

        $monthly[] = [
            'TOTAL',
            'Sejak pencatatan',
            (string) (int) $rows->sum('visitors'),
            (string) (int) $rows->sum('views'),
        ];

        return $this->csv(
            'statistik-kunjungan.csv',
            ['Bulan', 'Nama bulan', 'Pengunjung', 'Tayangan'],
            $monthly,
        );
    }

    private function month(Request $request): ?string
    {
        $validated = $request->validate([
            'month' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}$/'],
        ]);

        return $validated['month'] ?? null;
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     */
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

            abort_unless(is_resource($out), 500, 'Gagal membuka stream output.');

            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers, ';');

            foreach ($rows as $row) {
                fputcsv($out, $row, ';');
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
