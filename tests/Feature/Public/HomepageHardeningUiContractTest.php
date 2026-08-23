<?php

declare(strict_types=1);

it('keeps the public hero inside the main landmark', function () {
    $source = file_get_contents(resource_path('js/layouts/public-layout.tsx'));

    expect($source)
        ->toContain('const hero = region?.hero?.enabled ? (')
        ->toMatch('/<main id="main-content">\s*\{hero\}/')
        ->not->toMatch('/<SiteHeader[\s\S]*?\{hero\}[\s\S]*?\{fullBleed \? \(/');
});

it('names the homepage link and reports an empty header search', function () {
    $source = file_get_contents(resource_path('js/components/public/site-header.tsx'));

    expect($source)
        ->toContain('aria-label={`Beranda — ${siteName}`}')
        ->toContain('aria-invalid={Boolean(error)}')
        ->toContain('aria-describedby={error ? errorId : undefined}')
        ->toContain('Masukkan kata kunci pencarian.');
});

it('implements the keyboard and aria contract for homepage tabs', function () {
    $source = file_get_contents(resource_path('js/components/public/home/news-section.tsx'));

    expect($source)
        ->toContain('onKeyDown={handleTabKeyDown}')
        ->toContain('aria-controls="news-tabpanel"')
        ->toContain('tabIndex={isActive ? 0 : -1}')
        ->toContain('role="tabpanel"')
        ->toContain('aria-labelledby={`news-tab-${active}`}');
});

it('gives users control of persistent marquee motion without duplicate announcements', function () {
    $marquee = file_get_contents(resource_path('js/components/ui/marquee.tsx'));
    $announcement = file_get_contents(resource_path('js/components/public/announcement-ticker.tsx'));
    $services = file_get_contents(resource_path('js/components/public/home/service-marquee.tsx'));

    expect($marquee)
        ->toContain('paused?: boolean')
        ->toContain('aria-hidden={i > 0 ? true : undefined}')
        ->toContain('group-focus-within:[animation-play-state:paused]')
        ->toContain("'[animation-play-state:paused]': paused")
        ->and($announcement)->toContain('paused={paused}')
        ->and($services)->toContain('paused={paused}');
});

it('exposes visible focus and error relationships for rating controls', function () {
    $source = file_get_contents(resource_path('js/components/public/rating-summary.tsx'));

    expect($source)
        ->toContain('scoreError ? errorId : undefined')
        ->toContain('aria-invalid={Boolean(scoreError)}')
        ->toContain('focus-within:ring-2')
        ->toContain('min-h-11 min-w-11')
        ->toContain('id={errorId}');
});

it('keeps accessibility panel focus local and computes service time in WITA', function () {
    $toolbar = file_get_contents(resource_path('js/components/public/accessibility-toolbar.tsx'));
    $topBar = file_get_contents(resource_path('js/components/public/top-bar.tsx'));

    expect($toolbar)
        ->toContain('triggerRef')
        ->toContain('panelRef.current?.querySelector')
        ->toContain('triggerRef.current?.focus()')
        ->and($topBar)
        ->toContain("timeZone: 'Asia/Makassar'")
        ->not->toContain('now.getHours()');
});

it('adapts dense homepage regions for mobile and tablet widths', function () {
    $hero = file_get_contents(resource_path('js/components/public/hero.tsx'));
    $quickAccess = file_get_contents(resource_path('js/components/public/home/quick-access.tsx'));
    $news = file_get_contents(resource_path('js/components/public/home/news-section.tsx'));
    $hoursAgenda = file_get_contents(resource_path('js/components/public/home/hours-agenda.tsx'));
    $documents = file_get_contents(resource_path('js/components/public/home/document-downloads.tsx'));
    $survey = file_get_contents(resource_path('js/components/public/home/survey-widget.tsx'));
    $footer = file_get_contents(resource_path('js/components/public/site-footer.tsx'));

    expect($hero)
        ->toContain('md:grid-cols-[1.05fr_0.95fr]')
        ->toContain('min-h-12 w-full items-center justify-center')
        ->toContain('sm:w-auto')
        ->and($quickAccess)
        ->toContain('md:grid-cols-[0.9fr_1.1fr]')
        ->toContain('md:grid-cols-1')
        ->toContain('lg:grid-cols-2')
        ->and($news)
        ->toContain('overflow-x-auto')
        ->toContain('min-h-11 shrink-0')
        ->toContain('md:grid-cols-[1.05fr_0.95fr]')
        ->and($hoursAgenda)->toContain('md:grid-cols-[0.8fr_1.2fr]')
        ->and($documents)->toContain('md:grid-cols-[0.85fr_1.15fr]')
        ->and($survey)->toContain('md:grid-cols-[0.85fr_1.15fr]')
        ->and($footer)
        ->toContain('min-h-12 w-full items-center justify-center')
        ->toContain('sm:w-auto');
});

it('provides an accessible hybrid content reader on posts and default pages', function () {
    $component = file_get_contents(resource_path('js/components/public/content-reader.tsx'));
    $hook = file_get_contents(resource_path('js/hooks/use-content-reader.ts'));
    $post = file_get_contents(resource_path('js/pages/public/post-show.tsx'));
    $page = file_get_contents(resource_path('js/pages/public/page-show.tsx'));

    expect($component)
        ->toContain('data-testid="content-reader"')
        ->toContain('aria-live="polite"')
        ->toContain('content-reader-source')
        ->toContain('content-reader-rate')
        ->and($hook)
        ->toContain("'speechSynthesis' in window")
        ->toContain("router.on('start', stop)")
        ->toContain('URL.revokeObjectURL')
        ->toContain('AbortController')
        ->and($post)
        ->toContain('<ContentReader')
        ->toContain("html={post.body ?? ''}")
        ->and($page)
        ->toContain('<ContentReader')
        ->toContain("html={page.content?.html ?? ''}");
});

it('honors mobile safe areas for the viewport and floating utilities', function () {
    $document = file_get_contents(resource_path('views/app.blade.php'));
    $accessibility = file_get_contents(resource_path('js/components/public/accessibility-toolbar.tsx'));
    $whatsapp = file_get_contents(resource_path('js/components/public/whatsapp-float.tsx'));
    $faq = file_get_contents(resource_path('js/components/public/faq-chat.tsx'));

    expect($document)
        ->toContain('viewport-fit=cover')
        ->and($accessibility)
        ->toContain('env(safe-area-inset-left)')
        ->toContain('env(safe-area-inset-bottom)')
        ->and($whatsapp)
        ->toContain('env(safe-area-inset-right)')
        ->toContain('env(safe-area-inset-bottom)')
        ->and($faq)
        ->toContain('env(safe-area-inset-right)')
        ->toContain('env(safe-area-inset-bottom)');
});

it('contains large statistics and the FAQ panel on short mobile viewports', function () {
    $stats = file_get_contents(resource_path('js/components/public/home/stats-counter.tsx'));
    $faq = file_get_contents(resource_path('js/components/public/faq-chat.tsx'));

    expect($stats)
        ->toContain('gap-x-5')
        ->toContain('sm:gap-x-8')
        ->toContain('text-[clamp(1.75rem,4vw,2.75rem)]')
        ->and($faq)->toContain('h-[min(28rem,calc(100dvh-10rem-env(safe-area-inset-bottom)))]');
});

it('floats the footer cta band with dark clearance above it', function () {
    $footer = file_get_contents(resource_path('js/components/public/site-footer.tsx'));

    expect($footer)
        ->toContain('pt-20')
        ->toContain('md:pt-24')
        ->not->toContain('-mt-16')
        ->toContain('-mt-8')
        ->toContain('md:-mt-10');
});

it('keeps the survey and after-content widgets aligned before the footer', function () {
    $layout = file_get_contents(resource_path('js/layouts/public-layout.tsx'));
    $survey = file_get_contents(resource_path('js/components/public/home/survey-widget.tsx'));
    $htmlWidget = file_get_contents(resource_path('js/components/public/widgets/html-widget.tsx'));

    expect($layout)
        ->toContain('data-testid="after-content-widgets"')
        ->toContain('mx-auto w-full max-w-7xl')
        ->toContain('px-5')
        ->toContain('sm:px-8')
        ->toContain('lg:px-10')
        ->toContain('pb-24')
        ->toContain('md:pb-28')
        ->and($survey)
        ->toContain('space="sm"')
        ->toContain('md:items-center')
        ->and($htmlWidget)
        ->toContain('[&>:first-child]:mt-0');
});

it('renders the public services section below the hero without overlapping it', function () {
    $quickAccess = file_get_contents(resource_path('js/components/public/home/quick-access.tsx'));
    $hero = file_get_contents(resource_path('js/components/public/hero.tsx'));

    expect($quickAccess)
        ->not->toContain('-mt-12')
        ->not->toContain('sm:-mt-14')
        ->not->toContain('md:-mt-20')
        ->not->toContain('lg:-mt-24')
        ->toContain('pt-14')
        ->toContain('lg:pt-24')
        ->and($hero)
        ->not->toContain('md:pb-36')
        ->toContain('sm:pb-20')
        ->toContain('md:pb-24');
});

it('avoids preloading unused homepage font variants', function () {
    $viteConfig = file_get_contents(base_path('vite.config.ts'));

    expect($viteConfig)
        ->toMatch("/bunny\\('Plus Jakarta Sans',[\\s\\S]*?preload: false[\\s\\S]*?\\}\\)/")
        ->toMatch("/bunny\\('Newsreader',[\\s\\S]*?preload: false[\\s\\S]*?\\}\\)/");
});
