import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

export type BadgeStatus = 'passed' | 'needs_review' | 'failed' | 'processing';

const LOOK: Record<BadgeStatus, { icon: IconName; label: string }> = {
  passed: { icon: 'check-circle', label: 'Ready' },
  needs_review: { icon: 'alert', label: 'Needs review' },
  failed: { icon: 'x-circle', label: 'Failed' },
  processing: { icon: 'loader', label: 'Processing' },
};

/** Figma "Status badge". Status is always an icon and a word, never colour alone. */
@Component({
  selector: 'ss-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <span class="badge" [class]="'badge badge--' + status()">
      <ss-icon [name]="look().icon" [size]="16" />
      {{ text() }}
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      height: 24px;
      padding: 0 var(--space-2);
      border-radius: var(--radius-sm);
      font: 600 12px/1 var(--font-sans);
      white-space: nowrap;
    }
    .badge--passed {
      background: var(--color-success-tint);
      color: var(--color-success);
    }
    .badge--needs_review {
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
    .badge--failed {
      background: var(--color-error-tint);
      color: var(--color-error);
    }
    .badge--processing {
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    .badge--processing ss-icon {
      animation: spin 1.2s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<BadgeStatus>();
  /** Overrides the default word, for example "2 slides failed". */
  readonly label = input<string>();

  protected readonly look = computed(() => LOOK[this.status()]);
  protected readonly text = computed(() => this.label() ?? this.look().label);
}
