import tailwindcss from '@tailwindcss/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vite';

// https://vite.dev/config/
// `base` controls the asset path prefix (including the voiceover in /audio).
// Locally it's the root ("/"); on GitHub Pages the project is served from /<repo>/,
// so CI sets VITE_BASE. The app reads it as import.meta.env.BASE_URL.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    tailwindcss(),
    svelte(),
    // Service worker precaches the app shell, fonts and all voiceover clips, so the
    // app works fully offline (and is installable as a PWA) after the first visit.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,mp3}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        name: 'Allô Numéro',
        short_name: 'Allô Numéro',
        description: 'Тренажёр произношения французского номера телефона.',
        lang: 'ru',
        theme_color: '#0055a4',
        background_color: '#f7f8fc',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
});
