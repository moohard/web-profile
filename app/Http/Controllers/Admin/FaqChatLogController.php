<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FaqChatMessage;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FaqChatLogController extends Controller
{
    public function index(Request $request): Response
    {
        $session = $request->query('session') ?: null;

        $query = FaqChatMessage::query()->latest('id');

        if ($session !== null) {
            $query->where('session_id', $session);
        }

        $messages = $query->paginate(20)->withQueryString()->through(fn (FaqChatMessage $message): array => [
            'id' => $message->id,
            'session_id' => $message->session_id,
            'question' => $message->question,
            'answer' => $message->answer,
            'failed' => $message->failed,
            'created_at' => $message->created_at?->toIso8601String(),
        ]);

        return Inertia::render('admin/faq-chats/index', [
            'messages' => $messages,
            'stats' => [
                'total' => FaqChatMessage::count(),
                'sessions' => FaqChatMessage::distinct('session_id')->count('session_id'),
                'last7' => FaqChatMessage::where('created_at', '>=', now()->subDays(7))->count(),
                'failed' => FaqChatMessage::where('failed', true)->count(),
            ],
            'topQuestions' => FaqChatMessage::query()
                ->selectRaw('min(question) as question, count(*) as total')
                ->groupByRaw('lower(trim(question))')
                ->orderByDesc('total')
                ->limit(10)
                ->toBase()
                ->get()
                ->map(fn ($row): array => ['question' => $row->question, 'total' => (int) $row->total])
                ->all(),
            'filters' => ['session' => $session],
        ]);
    }
}
