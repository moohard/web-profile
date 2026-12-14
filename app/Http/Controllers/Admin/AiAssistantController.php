<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Enums\AiTask;
use App\Http\Controllers\Controller;
use App\Models\AiConfig;
use App\Models\WritingStyle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AiAssistantController extends Controller
{
    /**
     * @var array<string, string>
     */
    private const TASK_LABELS = [
        'Translation' => 'Terjemahan Bahasa',
        'ContentRefinement' => 'Penyempurnaan Gaya Penulisan',
        'MarkupConform' => 'Penyesuaian Markup HTML',
        'FaqAnswer' => 'Jawaban Otomatis Chatbot FAQ',
    ];

    /**
     * Halaman terpadu Asisten AI: menyatukan Gaya Bahasa & Konfigurasi Provider AI.
     * Konfigurasi teknis provider/model/endpoint hanya dikirim bila pengguna memiliki admin.access-system.
     */
    public function index(Request $request): Response
    {
        $canManageProviders = $request->user()?->can('admin.access-system') ?? false;

        $configs = $canManageProviders
            ? array_map(function (AiTask $task): array {
                $config = AiConfig::firstOrNew(['task' => $task], ['enabled' => false]);

                return [
                    'task' => $task->value,
                    'label' => self::TASK_LABELS[$task->value],
                    'base_url' => $config->base_url ?? '',
                    'model' => $config->model ?? '',
                    'system_prompt' => $config->system_prompt ?? '',
                    'enabled' => $config->enabled,
                    'has_key' => (string) $config->getRawOriginal('api_key') !== '',
                ];
            }, AiTask::cases())
            : null;

        $writingStyles = WritingStyle::query()
            ->withExists('contentTypes')
            ->orderBy('name')
            ->get(['id', 'name', 'prompt'])
            ->map(fn (WritingStyle $style): array => [
                'id' => $style->id,
                'name' => $style->name,
                'prompt' => $style->prompt,
                'is_in_use' => (bool) $style->content_types_exists,
            ])
            ->values()
            ->all();

        return Inertia::render('admin/ai-assistant/index', [
            'canManageProviders' => $canManageProviders,
            'configs' => $configs,
            'writingStyles' => $writingStyles,
        ]);
    }

    /**
     * Perbarui gaya bahasa penulisan oleh Admin Sistem atau Pengelola Website.
     */
    public function updateWritingStyle(Request $request, WritingStyle $writingStyle): RedirectResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('writing_styles', 'name')->ignore($writingStyle->id),
            ],
            'prompt' => ['nullable', 'string', 'max:10000'],
        ]);

        $writingStyle->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Gaya bahasa berhasil diperbarui.']);

        return back()->with('success', 'Gaya bahasa berhasil diperbarui.');
    }
}
