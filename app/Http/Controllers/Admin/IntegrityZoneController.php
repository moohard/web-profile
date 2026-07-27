<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IntegrityZoneRequest;
use App\Models\IntegrityZone;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class IntegrityZoneController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/integrity-zones/index', [
            'integrityZones' => IntegrityZone::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/integrity-zones/form');
    }

    public function store(IntegrityZoneRequest $request): RedirectResponse
    {
        IntegrityZone::create($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
    }

    public function edit(IntegrityZone $integrityZone): Response
    {
        return Inertia::render('admin/integrity-zones/form', ['integrityZone' => $integrityZone]);
    }

    public function update(IntegrityZoneRequest $request, IntegrityZone $integrityZone): RedirectResponse
    {
        $integrityZone->update($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
    }

    public function destroy(IntegrityZone $integrityZone): RedirectResponse
    {
        $integrityZone->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
    }
}
