import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Figma "Stat card": a small label, one big number and a line under it. */
@Component({
  selector: 'ss-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="label">{{ label() }}</p>
    <p class="value" [class]="'value value--' + tone()">{{ value() }}</p>
    @if (sub()) {
      <p class="sub">{{ sub() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
    }
    :host([data-flat]) {
      border: 0;
      background: var(--color-hover);
    }
    .label,
    .sub {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .value {
      margin: var(--space-1) 0;
      font: 500 24px/1.2 var(--font-heading);
      font-variant-numeric: tabular-nums;
    }
    .value--ok {
      color: var(--color-success);
    }
    .value--error {
      color: var(--color-error);
    }
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly sub = input('');
  readonly tone = input<'plain' | 'ok' | 'error'>('plain');
}
