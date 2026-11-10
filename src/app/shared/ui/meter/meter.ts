import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A thin horizontal bar for a share or a part of a limit. The numbers next to it carry the
 * meaning; the bar is decoration for sighted users, so it is hidden from screen readers.
 */
@Component({
  selector: 'ss-meter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="fill"
    [class]="'fill fill--' + tone()"
    [style.width.%]="percent()"
  ></span>`,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
      height: 6px;
      border-radius: 3px;
      background: var(--color-border);
      overflow: hidden;
    }
    .fill {
      display: block;
      height: 100%;
      border-radius: 3px;
      background: var(--color-brand-primary);
    }
    .fill--warn {
      background: var(--color-warning);
    }
    .fill--error {
      background: var(--color-error);
    }
  `,
})
export class Meter {
  /** 0 to 1. Values outside are clamped. */
  readonly value = input.required<number>();
  readonly tone = input<'brand' | 'warn' | 'error'>('brand');

  protected readonly percent = computed(() => {
    const v = this.value();
    return Number.isFinite(v) ? Math.min(100, Math.max(0, v * 100)) : 0;
  });
}

/** Red at or over the limit, amber from 90%, brand colour below. */
export function limitTone(spent: number, limit: number): 'brand' | 'warn' | 'error' {
  if (limit <= 0 || spent >= limit) return 'error';
  return spent / limit >= 0.9 ? 'warn' : 'brand';
}
