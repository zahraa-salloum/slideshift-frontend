import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

export type TagTone = 'ok' | 'warn' | 'error' | 'info';

const ICON: Record<TagTone, IconName> = {
  ok: 'check-circle',
  warn: 'alert',
  error: 'x-circle',
  info: 'loader',
};

/** Figma "Status badge" with any text: a run result, a check outcome. Icon and word, never colour alone. */
@Component({
  selector: 'ss-tone-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `<ss-icon [name]="icon()" [size]="16" />{{ label() }}`,
  host: { '[class]': "'tag tag--' + tone()" },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-height: 24px;
      padding: 2px var(--space-2);
      border-radius: var(--radius-sm);
      font: 600 12px/1.3 var(--font-sans);
    }
    :host(.tag--ok) {
      background: var(--color-success-tint);
      color: var(--color-success);
    }
    :host(.tag--warn) {
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
    :host(.tag--error) {
      background: var(--color-error-tint);
      color: var(--color-error);
    }
    :host(.tag--info) {
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
  `,
})
export class ToneTag {
  readonly label = input.required<string>();
  readonly tone = input<TagTone>('info');

  protected readonly icon = computed(() => ICON[this.tone()]);
}
