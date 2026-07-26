<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageLinkRequest;
use App\Models\HomepageLink;
use App\Support\PublicLayoutProps;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

    /**
     * Unggah berkas dokumen (PDF/DOC/DOCX/XLS/XLSX) untuk item beranda
     * bergrup "document" dan kembalikan URL publiknya.
     */
    public function uploadDocument(): JsonResponse
    {
        $validated = request()->validate([
            'file' => ['required', 'file', 'mimes:pdf,doc,docx,xls,xlsx', 'max:10240'],
        ]);

        $file = $validated['file'];
        abort_unless($file instanceof UploadedFile, 422, 'Berkas tidak valid.');

        $path = $file->store('homepage-documents', 'public');

        return response()->json(['url' => Storage::disk('public')->url($path)]);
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
