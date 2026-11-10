import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Button } from '../../shared/ui/button/button';
import { Logo } from '../../shared/ui/logo/logo';

/** Rendered on the server with HTTP status 404 (see app.routes.server.ts). */
@Component({
  selector: 'ss-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Button, Logo],
  template: `
    <main id="main-content" class="wrap">
      <ss-logo />
      <h1 class="text-display">Page not found</h1>
      <p>The page you are looking for does not exist or has moved.</p>
      <a ssButton variant="primary" routerLink="/">Go to SlideShift</a>
    </main>
  `,
  styles: `
    .wrap {
      display: grid;
      justify-items: center;
      align-content: center;
      gap: var(--space-4);
      min-height: 100dvh;
      padding: var(--space-6);
      text-align: center;
      background: var(--color-surface);
    }
    p {
      color: var(--color-text-secondary);
      margin-bottom: var(--space-4);
    }
  `,
})
export class NotFoundPage {}
