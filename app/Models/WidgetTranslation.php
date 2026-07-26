<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\LogsAdminActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $widget_id
 * @property int $language_id
 * @property ?string $title
 * @property ?string $content
 */
class WidgetTranslation extends Model
{
    use LogsAdminActivity;

    protected $fillable = [
        'widget_id',
        'language_id',
        'title',
        'content',
    ];

    /** @return BelongsTo<Widget, $this> */
    public function widget(): BelongsTo
    {
        return $this->belongsTo(Widget::class);
    }

    /** @return BelongsTo<Language, $this> */
    public function language(): BelongsTo
    {
        return $this->belongsTo(Language::class);
    }
}
