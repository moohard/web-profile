<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\InnovationRequest;
use App\Models\Innovation;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class InnovationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/innovations/index', [
            'innovations' => Innovation::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/innovations/form');
    }

    public function store(InnovationRequest $request): RedirectResponse
    {
        Innovation::create($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
    }

    public function edit(Innovation $innovation): Response
    {
        return Inertia::render('admin/innovations/form', ['innovation' => $innovation]);
    }

    public function update(InnovationRequest $request, Innovation $innovation): RedirectResponse
    {
        $innovation->update($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
    }

    public function destroy(Innovation $innovation): RedirectResponse
    {
        $innovation->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
    }
}
