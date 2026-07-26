<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Riwayat tanya-jawab chatbot FAQ pengunjung (data publik, bukan aksi admin —
 * sengaja tanpa LogsAdminActivity).
 *
 * @property int $id
 * @property string $session_id
 * @property string $question
 * @property string $answer
 * @property bool $failed
 */
class FaqChatMessage extends Model
{
    protected $fillable = [
        'session_id',
        'question',
        'answer',
        'failed',
    ];

    protected function casts(): array
    {
        return [
            'failed' => 'boolean',
        ];
    }
}
