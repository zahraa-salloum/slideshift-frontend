import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

/** Dashed box with an icon, a title, a sentence and an optional action (projected). */
@Component({
  selector: 'ss-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <span class="icon"><ss-icon [name]="icon()" [size]="20" /></span>
    <p class="title">{{ title() }}</p>
    <p class="text">{{ text() }}</p>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-10) var(--space-6);
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-lg);
      text-align: center;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      margin-bottom: var(--space-2);
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    .title {
      font: 600 14px/1.5 var(--font-sans);
    }
    .text {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
      margin-bottom: var(--space-2);
    }
  `,
})
export class EmptyState {
  readonly icon = input<IconName>('folder');
  readonly title = input.required<string>();
  readonly text = input.required<string>();
}
