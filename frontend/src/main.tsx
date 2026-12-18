/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initAuth } from '@/auth';
import { ErrorBoundary, ErrorFallback } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toast';
import { applyBranding, loadAppConfig } from '@/config';
import { ThemeProvider } from '@/hooks/theme-provider';
import { notifyError } from '@/lib/notifications';

import { routeTree } from './routeTree.gen';

import '@fontsource-variable/geist';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import 'katex/dist/katex.min.css';

import './main.css';

// The localStorage key for the theme preference. It differs from the Nebari
// hook's default key so users keep the choice saved under the app's own key,
// and must match the pre-paint bootstrap script in `index.html`.
const THEME_STORAGE_KEY = 'nebari-chat:themeMode';

// Create the singleton query client.
//
// All query and mutation failures are funneled through `notifyError`, so
// every async data path surfaces a user-facing toast without per-call wiring.
const client = new QueryClient({
  queryCache: new QueryCache({ onError: (error) => notifyError(error) }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // A form that shows the failure next to its fields opts out of the toast.
      if (!mutation.meta?.showsOwnErrors) {
        notifyError(error);
      }
    },
  }),
});

// Create the main router object.
const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  defaultErrorComponent: ErrorFallback,
  context: { client },
});

// Register the router for type safety.
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

// A react component that bootstraps the application.
function App() {
  return (
    <StrictMode>
      <ErrorBoundary>
        <ThemeProvider storageKey={THEME_STORAGE_KEY}>
          <QueryClientProvider client={client}>
            <RouterProvider router={router} />
            <Toaster />
          </QueryClientProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}

// Bootstrap the application.
//
// Runtime config is loaded from `/config.json` first so branding can be applied
// (title, favicon, theme tokens) and Keycloak initialized before React mounts.
async function bootstrap() {
  const config = await loadAppConfig();
  applyBranding(config.branding);
  await initAuth(config.keycloak);
  createRoot(document.getElementById('root')!).render(<App />);
}

bootstrap();
