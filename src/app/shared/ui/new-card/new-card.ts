import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon } from '../icon/icon';

/** Dashed "New course" card. Applied to a <button> so it is a real control. */
@Component({
  selector: 'button[ssNewCard]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <ss-icon name="plus" [size]="20" />
    <span class="title">{{ title() }}</span>
    <span class="text">{{ text() }}</span>
  `,
  host: { type: 'button' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      min-height: 150px;
      height: 100%;
      width: 100%;
      padding: var(--space-4);
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-lg);
      background: transparent;
      color: var(--color-brand-primary);
      cursor: pointer;
    }
    :host(:hover) {
      background: var(--color-hover);
    }
    .title {
      font: 600 14px/1.4 var(--font-sans);
    }
    .text {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
  `,
})
export class NewCard {
  readonly title = input.required<string>();
  readonly text = input('');
}
