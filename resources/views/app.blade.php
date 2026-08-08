<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script nonce="{{ \Illuminate\Support\Facades\Vite::cspNonce() }}">
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Terapkan preferensi aksesibilitas (ukuran teks & kontras tinggi) sebelum paint --}}
        <script nonce="{{ \Illuminate\Support\Facades\Vite::cspNonce() }}">
            (function() {
                try {
                    const prefs = JSON.parse(localStorage.getItem('a11y-prefs') || 'null');
                    if (!prefs) return;
                    if (prefs.scale && prefs.scale !== 100) {
                        document.documentElement.style.fontSize = prefs.scale + '%';
                    }
                    if (prefs.contrast) {
                        document.documentElement.classList.add('hc');
                    }
                } catch (e) {}
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }
        </style>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts

        @viteReactRefresh
        @php($isPublicPage = str_starts_with($page['component'], 'public/'))
        @php($isSettingsPage = str_starts_with($page['component'], 'settings/'))
        @vite([
            'resources/css/app.css',
            $isPublicPage
                ? 'resources/js/public.tsx'
                : ($isSettingsPage ? 'resources/js/settings.tsx' : 'resources/js/app.tsx'),
            "resources/js/pages/{$page['component']}.tsx",
        ])
        <x-inertia::head>
            <title>{{ config('app.name', 'Papenajam') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
