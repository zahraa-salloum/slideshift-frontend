import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatMoney } from '../../utils/format';

export interface DaySeries {
  label: string;
  /** Amounts in USD for each day ("YYYY-MM-DD"). Missing days are 0. */
  values: Record<string, number>;
}

/** Every day of a month as "YYYY-MM-DD", from "YYYY-MM". */
export function monthDays(month: string): string[] {
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

function shortDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, date)));
}

/**
 * Figma "Spend per day": one slot per day of the month, bars stacked when there are two
 * series. Days without spend show a short line. The same numbers are in a table that only
 * screen readers see, since a bar chart alone tells them nothing.
 */
@Component({
  selector: 'ss-day-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bars" aria-hidden="true">
      @for (day of days(); track day.day) {
        <span class="slot" [title]="day.title">
          @if (day.total > 0) {
            @for (part of day.parts; track $index) {
              <span
                class="bar"
                [class.bar--second]="$index === 1"
                [class.bar--third]="$index === 2"
                [class.bar--today]="day.day === highlight()"
                [style.height.%]="part"
              ></span>
            }
          } @else {
            <span class="empty"></span>
          }
        </span>
      }
    </div>
    <div class="axis" aria-hidden="true">
      <span>{{ first() }}</span>
      @if (series().length > 1 || highlight()) {
        <span class="legend">
          @for (item of legend(); track item.label; let i = $index) {
            <span><i [class]="'key key--' + i"></i>{{ item.label }}</span>
          }
        </span>
      }
      <span>{{ last() }}</span>
    </div>
    <table class="sr-only">
      <caption>
        {{
          caption()
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">Day</th>
          @for (s of series(); track s.label) {
            <th scope="col">{{ s.label }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (day of spentDays(); track day.day) {
          <tr>
            <th scope="row">{{ day.label }}</th>
            @for (value of day.values; track $index) {
              <td>{{ money(value) }}</td>
            }
          </tr>
        } @empty {
          <tr>
            <td [attr.colspan]="series().length + 1">Nothing spent this month.</td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host {
      display: block;
    }
    .bars {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      height: 128px;
      border-bottom: 1px solid var(--color-border);
    }
    .slot {
      display: flex;
      flex: 1;
      flex-direction: column-reverse;
      justify-content: flex-start;
      height: 100%;
      min-width: 0;
    }
    .bar {
      display: block;
      width: 100%;
      background: var(--color-brand-primary);
    }
    .bar:last-child {
      border-radius: 2px 2px 0 0;
    }
    .bar--second,
    .bar--today {
      background: var(--color-brand-secondary);
    }
    .bar--third {
      background: var(--color-text-secondary);
    }
    .empty {
      display: block;
      height: 2px;
      background: var(--color-border);
    }
    .axis {
      display: flex;
      justify-content: space-between;
      gap: var(--space-4);
      margin-top: var(--space-2);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-4);
    }
    .key {
      display: inline-block;
      width: 10px;
      height: 10px;
      margin-right: var(--space-1);
      border-radius: 2px;
      background: var(--color-brand-primary);
      vertical-align: -1px;
    }
    .key--1 {
      background: var(--color-brand-secondary);
    }
    .key--2 {
      background: var(--color-text-secondary);
    }
  `,
})
export class DayChart {
  /** "YYYY-MM" */
  readonly month = input.required<string>();
  /** One series, or up to three stacked (first at the bottom). */
  readonly series = input.required<DaySeries[]>();
  /** A day drawn in the second colour, such as today. */
  readonly highlight = input<string | null>(null);
  /** Legend names for the earlier days and the highlighted day, with one series. */
  readonly highlightLabels = input<[string, string]>(['Earlier days', 'Today']);
  readonly caption = input('Spend per day');

  private readonly all = computed(() =>
    monthDays(this.month()).map((day) => {
      const values = this.series().map((s) => s.values[day] ?? 0);
      return { day, values, total: values.reduce((a, b) => a + b, 0) };
    }),
  );

  protected readonly days = computed(() => {
    const max = Math.max(0, ...this.all().map((d) => d.total));
    return this.all().map((d) => ({
      day: d.day,
      total: d.total,
      // Each part as a share of the chart height; the tallest day fills it.
      parts: d.values.map((v) => (max ? (v / max) * 100 : 0)),
      title: `${shortDate(d.day)}: ${formatMoney(d.total.toFixed(2))}`,
    }));
  });

  protected readonly spentDays = computed(() =>
    this.all()
      .filter((d) => d.total > 0)
      .map((d) => ({ day: d.day, label: shortDate(d.day), values: d.values })),
  );

  protected readonly legend = computed(() =>
    this.series().length > 1
      ? this.series().map((s) => ({ label: s.label }))
      : this.highlightLabels().map((label) => ({ label })),
  );

  protected readonly first = computed(() => shortDate(monthDays(this.month())[0]));
  protected readonly last = computed(() => {
    const days = monthDays(this.month());
    return shortDate(days[days.length - 1]);
  });

  protected money(value: number): string {
    return formatMoney(value.toFixed(2));
  }
}
