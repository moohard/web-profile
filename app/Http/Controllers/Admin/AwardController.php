<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AwardRequest;
use App\Models\Award;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AwardController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/awards/index', [
            'awards' => Award::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/awards/form');
    }

    public function store(AwardRequest $request): RedirectResponse
    {
        Award::create($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }

    public function edit(Award $award): Response
    {
        return Inertia::render('admin/awards/form', ['award' => $award]);
    }

    public function update(AwardRequest $request, Award $award): RedirectResponse
    {
        $award->update($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }

    public function destroy(Award $award): RedirectResponse
    {
        $award->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }
}
