import { InjectionToken } from '@angular/core';

/**
 * Base path of the API. Relative on purpose: in development the Angular dev server proxies
 * /api to the backend (proxy.conf.json), and in production a reverse proxy serves both on
 * one origin. Same origin means no CORS and the SameSite=Strict refresh cookie just works.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1',
});

/** Sent on every API call. The backend requires it on cookie authenticated endpoints (CSRF). */
export const CSRF_HEADER = { name: 'X-Requested-With', value: 'SlideShift' } as const;
