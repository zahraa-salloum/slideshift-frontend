import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, {
  type NextFunction,
  type Request as ExpressRequest,
  type Response as ExpressResponse,
} from 'express';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

/**
 * Serves the built app: static files, prerendered pages and server rendered pages.
 * The API is not served here. In production a reverse proxy routes /api to the backend
 * on the same origin, so the browser never makes a cross origin call.
 */
const browserDistFolder = join(import.meta.dirname, '../browser');
const isProduction = process.env['NODE_ENV'] === 'production';

const app = express();
const angularApp = new AngularNodeAppEngine();

app.disable('x-powered-by');

/** Content Security Policy for one HTML response. Scripts run only with this nonce. */
export function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data:",
    "font-src 'self'",
    // Angular component styles are injected at runtime.
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    // Generated lessons load in sandboxed iframes from the API origin.
    "frame-src 'self'",
  ].join('; ');
}

/** Give every <script> in the page the nonce, so the policy above lets it run. */
export function addNonce(html: string, nonce: string): string {
  return html.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);
}

/** Headers that apply to every response, HTML or not. */
app.use((_req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  next();
});

/** Static files: hashed bundles are cached for a year, everything else revalidates. */
app.use(
  express.static(browserDistFolder, {
    index: false,
    redirect: false,
    setHeaders: (res, path) => {
      const hashed = /-[0-9A-Z]{8,}\.(js|css)$/i.test(path) || /[\\/]media[\\/]/.test(path);
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  }),
);

/** Everything else is rendered by Angular (prerendered, server or client shell). */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) return next();
      if (!response.headers.get('content-type')?.includes('text/html')) {
        return writeResponseToNodeResponse(response, res);
      }
      const nonce = randomBytes(16).toString('base64');
      const html = addNonce(await response.text(), nonce);
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      headers.set('Content-Security-Policy', contentSecurityPolicy(nonce));
      headers.set('Cache-Control', 'no-store');
      return writeResponseToNodeResponse(
        new Response(html, { status: response.status, headers }),
        res,
      );
    })
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = Number(process.env['PORT'] ?? 4000);
  app.listen(port, (error) => {
    if (error) throw error;
    console.warn(`SlideShift web listening on http://localhost:${port}`);
  });
}

/** Request handler used by the Angular CLI dev server and during build. */
export const reqHandler = createNodeRequestHandler(app);
