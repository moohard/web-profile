import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laravel({
            input: [
                'resources/css/app.css',
                'resources/js/app.tsx',
                'resources/js/public.tsx',
                'resources/js/settings.tsx',
            ],
            ssr: 'resources/js/ssr.tsx',
            refresh: true,
            fonts: [
                bunny('Plus Jakarta Sans', {
                    weights: [400, 500, 600, 700, 800],
                    preload: false,
                }),
                bunny('Newsreader', {
                    weights: [400, 500, 600, 700],
                    preload: false,
                }),
            ],
        }),
        inertia({
            ssr: {
                entry: 'resources/js/ssr.tsx',
            },
        }),
        react({
            babel: {
                plugins: ['babel-plugin-react-compiler'],
            },
        }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
        }),
    ],
    build: {
        // Pecah vendor besar agar bundle awal beranda lebih ringan (Core Web Vitals).
        rollupOptions: {
            output: {
                manualChunks(id: string) {
                    if (!id.includes('node_modules')) {
                        return undefined;
                    }

                    if (id.includes('motion') || id.includes('framer')) {
                        return 'vendor-motion';
                    }

                    if (id.includes('lucide-react')) {
                        return 'vendor-icons';
                    }

                    if (id.includes('@radix-ui')) {
                        return 'vendor-radix';
                    }

                    if (id.includes('react-dom')) {
                        return 'vendor-react-dom';
                    }

                    if (
                        id.includes('/node_modules/react/') ||
                        id.includes('/node_modules/scheduler/')
                    ) {
                        return 'vendor-react-core';
                    }

                    return undefined;
                },
            },
        },
    },
});
