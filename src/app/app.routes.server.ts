import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Rendering per route.
 *
 * - Public pages are prerendered at build time: fast, cacheable, fully indexable.
 * - Pages behind log in render in the browser only. They need the user's session, have
 *   nothing to index, and are marked noindex.
 * - The reset page renders in the browser because its token lives in the URL fragment.
 * - Anything else is rendered on the server with a real 404 status.
 */
const appRoutes = [
  '',
  'projects',
  'projects/**',
  'courses',
  'courses/**',
  'search',
  'templates/**',
  'usage',
  'help',
  'profile',
  'help/**',
  'admin',
  'admin/**',
];

export const serverRoutes: ServerRoute[] = [
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: 'signup', renderMode: RenderMode.Prerender },
  { path: 'forgot-password', renderMode: RenderMode.Prerender },
  { path: 'reset-password', renderMode: RenderMode.Client },
  ...appRoutes.map((path): ServerRoute => ({ path, renderMode: RenderMode.Client })),
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
