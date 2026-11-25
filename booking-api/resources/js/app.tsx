import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import ErrorBoundary from '@/components/ErrorBoundary';

createInertiaApp({
  title: (title) => (title ? `${title} — Peminjaman Ruang FSM` : 'Peminjaman Ruang FSM'),
  resolve: (name) =>
    resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob('./pages/**/*.tsx'),
    ),
  setup({ el, App, props }) {
    createRoot(el).render(
      <ErrorBoundary>
        <App {...props} />
        <Toaster richColors position="top-right" />
      </ErrorBoundary>,
    );
  },
  progress: { color: '#6999AF' },
});
