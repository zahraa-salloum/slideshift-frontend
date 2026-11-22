import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

/**
 * Figma "Icon button": Ghost or Outline, 36 px. The `label` is required because the button
 * has no visible text; it becomes the accessible name and the tooltip.
 */
@Component({
  selector: 'button[ssIconButton], a[ssIconButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `<ss-icon [name]="icon()" [size]="20" />`,
  host: {
    class: 'ss-icon-button',
    '[class.ss-icon-button--outline]': "variant() === 'outline'",
    '[class.ss-icon-button--danger]': 'danger()',
    '[attr.aria-label]': 'label()',
    '[attr.title]': 'label()',
  },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-brand-black);
      cursor: pointer;
      transition: background-color var(--motion-fast);
    }
    :host(:hover) {
      background: var(--color-hover);
    }
    :host(.ss-icon-button--outline) {
      border-color: var(--color-border);
      background: var(--color-surface);
    }
    :host(.ss-icon-button--danger) {
      color: var(--color-error);
    }
    :host(.ss-icon-button--danger:hover:not(:disabled)) {
      background: var(--color-error-tint);
    }
    :host(:disabled) {
      opacity: 0.4;
      cursor: not-allowed;
    }
  `,
})
export class IconButton {
  readonly icon = input.required<IconName>();
  readonly label = input.required<string>();
  readonly variant = input<'ghost' | 'outline'>('ghost');
  /** Red, for a button that deletes or removes something. */
  readonly danger = input(false);
}
