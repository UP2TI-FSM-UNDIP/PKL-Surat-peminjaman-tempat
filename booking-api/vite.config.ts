/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';

// Base aset diturunkan laravel-vite-plugin dari ASSET_URL + "build/".
// Jangan menimpanya di sini agar URL modulepreload tetap cocok dengan tag asset().
export default defineConfig({
  plugins: [
    // Vitest tidak butuh plugin Laravel, dan plugin itu menolak mode serve saat CI=true.
    !process.env.VITEST &&
      laravel({
        input: ['resources/css/app.css', 'resources/js/app.tsx'],
        refresh: true,
      }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  test: {
    // Spec Playwright di e2e/ dijalankan lewat `npm run test:e2e`, bukan Vitest.
    include: ['resources/js/**/*.test.{ts,tsx}'],
  },
});
