<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageLinkRequest;
use App\Models\HomepageLink;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class HomepageLinkController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/homepage-links/index', [
            'links' => HomepageLink::query()
                ->orderBy('group')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/homepage-links/form');
    }

    public function store(HomepageLinkRequest $request): RedirectResponse
    {
        HomepageLink::create($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
    }

    public function edit(HomepageLink $homepageLink): Response
    {
        return Inertia::render('admin/homepage-links/form', ['link' => $homepageLink]);
    }

    public function update(HomepageLinkRequest $request, HomepageLink $homepageLink): RedirectResponse
    {
        $homepageLink->update($request->validated());
        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
    }

    public function destroy(HomepageLink $homepageLink): RedirectResponse
    {
        $homepageLink->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
    }
}
