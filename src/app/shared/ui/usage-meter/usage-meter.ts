import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { UsageSummary } from '../../../core/models/usage.model';
import { formatMoney, formatResetDate } from '../../utils/format';

/** "Usage this month" box at the bottom of the sidebar. */
@Component({
  selector: 'ss-usage-meter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <span class="title">Usage this month</span>
      <span class="amount">{{ spent() }} / {{ limit() }}</span>
    </div>
    <div
      class="track"
      role="meter"
      aria-label="Usage this month"
      aria-valuemin="0"
      [attr.aria-valuemax]="usage().limit_usd"
      [attr.aria-valuenow]="usage().spent_usd"
      [attr.aria-valuetext]="spent() + ' of ' + limit() + ' used'"
    >
      <span
        class="fill"
        [class.fill--full]="usage().limit_reached"
        [style.width.%]="percent()"
      ></span>
    </div>
    <p class="note">
      @if (usage().limit_reached) {
        Limit reached. AI changes pause until {{ resets() }}.
      } @else {
        Resets on {{ resets() }}
      }
    </p>
  `,
  styles: `
    :host {
      display: block;
      padding: var(--space-3);
      border-radius: var(--radius-lg);
      background: var(--color-hover);
    }
    .row {
      display: flex;
      justify-content: space-between;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .title {
      font-weight: 600;
      color: var(--color-brand-black);
    }
    .track {
      height: 4px;
      margin: var(--space-2) 0;
      border-radius: 2px;
      background: var(--color-border);
      overflow: hidden;
    }
    .fill {
      display: block;
      height: 100%;
      background: var(--color-brand-primary);
    }
    .fill--full {
      background: var(--color-error);
    }
    .note {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
  `,
})
export class UsageMeter {
  readonly usage = input.required<UsageSummary>();

  protected readonly spent = computed(() => formatMoney(this.usage().spent_usd));
  protected readonly limit = computed(() => formatMoney(this.usage().limit_usd));
  protected readonly resets = computed(() => formatResetDate(this.usage().resets_on));
  protected readonly percent = computed(() => {
    const limit = Number(this.usage().limit_usd);
    if (!limit) return 0;
    return Math.min(100, (Number(this.usage().spent_usd) / limit) * 100);
  });
}
