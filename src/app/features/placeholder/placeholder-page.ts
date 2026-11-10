import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Button } from '../../shared/ui/button/button';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { IconName } from '../../shared/ui/icon/icons';

/**
 * Stands in for screens that are designed in Figma but not built yet (editor, wizard,
 * templates, account pages), so navigation never leads to a dead end. Each route passes
 * its heading and icon through route data.
 */
@Component({
  selector: 'ss-placeholder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Button, EmptyState],
  template: `
    <header class="page-header">
      <div>
        <h1 class="text-h1">{{ heading() }}</h1>
        <p>{{ summary() }}</p>
      </div>
    </header>
    <ss-empty-state
      [icon]="icon()"
      title="Coming soon"
      text="This part of SlideShift is on its way."
    >
      <a ssButton routerLink="/">Back to Home</a>
    </ss-empty-state>
  `,
})
export class PlaceholderPage {
  readonly heading = input.required<string>();
  readonly summary = input('');
  readonly icon = input<IconName>('sparkle');
}
