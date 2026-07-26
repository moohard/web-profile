<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Enums\AiTask;
use App\Http\Controllers\Controller;
use App\Models\AiConfig;
use App\Services\Ai\Tasks\FaqAnswerTask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class FaqChatController extends Controller
{
    public function store(Request $request, FaqAnswerTask $task): JsonResponse
    {
        abort_if(AiConfig::resolve(AiTask::FaqAnswer) === null, 503, 'Asisten FAQ sedang tidak tersedia.');

        $data = $request->validate([
            'message' => ['required', 'string', 'max:500'],
            'session_id' => ['required', 'string', 'max:64'],
            'history' => ['nullable', 'array', 'max:8'],
            'history.*.role' => ['required', 'in:user,assistant'],
            'history.*.content' => ['required', 'string', 'max:2000'],
        ]);

        try {
            $answer = $task->answer($data['message'], $data['history'] ?? []);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'answer' => 'Maaf, asisten sedang mengalami gangguan. Silakan coba lagi atau hubungi kami lewat halaman kontak.',
                'error' => true,
            ], 200);
        }

        return response()->json(['answer' => $answer]);
    }
}
