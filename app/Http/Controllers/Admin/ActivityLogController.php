<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

class ActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = [
            'causer' => $request->filled('causer') ? (int) $request->query('causer') : null,
            'subject' => $request->query('subject') ?: null,
            'event' => $request->query('event') ?: null,
        ];

        $query = Activity::query()->with('causer')->latest('id');

        if ($filters['causer'] !== null) {
            $query->where('causer_type', User::class)->where('causer_id', $filters['causer']);
        }

        if ($filters['subject'] !== null) {
            $query->where('subject_type', $filters['subject']);
        }

        if ($filters['event'] !== null) {
            $query->where('event', $filters['event']);
        }

        $activities = $query->paginate(25)->withQueryString()->through(function (Activity $activity): array {
            $changes = $activity->attribute_changes ?? collect();

            return [
                'id' => $activity->id,
                'event' => $activity->event ?? $activity->description,
                'log_name' => $activity->log_name,
                'description' => $activity->description,
                'subject_type' => $activity->subject_type !== null ? class_basename($activity->subject_type) : null,
                'subject_id' => $activity->subject_id,
                'causer' => $activity->causer instanceof User ? $activity->causer->name : null,
                'attributes' => (array) ($changes['attributes'] ?? []),
                'old' => (array) ($changes['old'] ?? []),
                'created_at' => $activity->created_at?->toIso8601String(),
            ];
        });

        return Inertia::render('admin/activity-log/index', [
            'activities' => $activities,
            'users' => User::query()->orderBy('name')->get(['id', 'name'])
                ->map(fn (User $user): array => ['id' => $user->id, 'name' => $user->name])
                ->all(),
            'subjects' => Activity::query()->whereNotNull('subject_type')->distinct()->orderBy('subject_type')
                ->pluck('subject_type')
                ->map(fn (string $type): array => ['value' => $type, 'label' => class_basename($type)])
                ->values()->all(),
            'events' => Activity::query()->whereNotNull('event')->distinct()->orderBy('event')
                ->pluck('event')->values()->all(),
            'filters' => $filters,
        ]);
    }
}
