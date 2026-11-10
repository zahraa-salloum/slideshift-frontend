import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

const ICON: Record<AlertTone, IconName> = {
  info: 'check-circle',
  success: 'check-circle',
  warning: 'alert',
  error: 'x-circle',
};

/** Inline note used for confirmations, hints and errors inside a page or dialog. */
@Component({
  selector: 'ss-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    @if (icon()) {
      <ss-icon [name]="iconName()" [size]="16" />
    }
    <div class="body"><ng-content /></div>
  `,
  host: {
    '[class]': "'alert alert--' + tone()",
    '[attr.role]': "tone() === 'error' ? 'alert' : 'status'",
  },
  styles: `
    :host {
      display: flex;
      gap: var(--space-2);
      align-items: flex-start;
      padding: var(--space-3) var(--space-3);
      border-radius: var(--radius-md);
      font: 400 12px/1.4 var(--font-sans);
    }
    ss-icon {
      margin-top: 1px;
    }
    :host(.alert--info) {
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    :host(.alert--success) {
      background: var(--color-success-tint);
      color: var(--color-success);
    }
    :host(.alert--warning) {
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
    :host(.alert--error) {
      background: var(--color-error-tint);
      color: var(--color-error);
    }
  `,
})
export class Alert {
  readonly tone = input<AlertTone>('info');
  readonly icon = input(true);

  protected readonly iconName = computed(() => ICON[this.tone()]);
}
