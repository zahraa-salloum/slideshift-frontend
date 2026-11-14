import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { AdminApi } from '../../core/data/admin.api';
import { Alert } from '../../shared/ui/alert/alert';
import { DayChart, DaySeries } from '../../shared/ui/day-chart/day-chart';
import { Meter, limitTone } from '../../shared/ui/meter/meter';
import { StatCard } from '../../shared/ui/stat-card/stat-card';
import { formatMoney } from '../../shared/utils/format';
import { loadForMonth } from './admin-context';
import { percent } from './admin-format';

/** Figma "Admin · Costs": spend, runs, pass rate, spend per day, where it goes, limits. */
@Component({
  selector: 'ss-admin-costs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, DayChart, Meter, StatCard],
  template: `
    @if (error(); as message) {
      <ss-alert tone="error">{{ message }}</ss-alert>
    } @else if (data(); as d) {
      <div class="stat-row">
        <ss-stat-card
          label="Spend this month"
          [value]="money(d.spend_usd)"
          [sub]="'across ' + plural(d.lecturers, 'lecturer')"
        />
        <ss-stat-card
          label="Runs"
          [value]="d.runs"
          [sub]="d.slide_runs + ' slides · ' + d.lesson_runs + ' lectures'"
        />
        <ss-stat-card
          label="Passed all checks"
          [value]="passRate()"
          [tone]="d.slides_total ? 'ok' : 'plain'"
          [sub]="d.slides_passed + ' of ' + d.slides_total + ' slides'"
        />
        <ss-stat-card
          label="Cost per passed slide"
          [value]="d.cost_per_passed_slide_usd ? '$' + d.cost_per_passed_slide_usd : '–'"
          sub="repairs included"
        />
      </div>

      <section class="ss-card" aria-labelledby="spend-day">
        <div class="ss-card__head">
          <h2 id="spend-day" class="text-h1">Spend per day</h2>
          <p>Slides and interactive lectures</p>
        </div>
        <ss-day-chart [month]="d.month" [series]="series()" caption="Spend per day by mode" />
      </section>

      <div class="pair">
        <section class="ss-card" aria-labelledby="money">
          <h2 id="money" class="text-h1">Where the money goes</h2>
          @for (kind of d.by_kind; track kind.kind) {
            <div class="line">
              <div class="line__text">
                <span>{{ kind.label }}</span>
                <span class="muted">{{ money(kind.cost_usd) }} · {{ pct(kind.share) }}</span>
              </div>
              <ss-meter [value]="kind.share" />
            </div>
          } @empty {
            <p class="muted">Nothing spent this month.</p>
          }
        </section>

        <section class="ss-card" aria-labelledby="closest">
          <h2 id="closest" class="text-h1">Closest to their limit</h2>
          @for (row of d.closest; track row.user_id) {
            <div class="line">
              <div class="line__text">
                <span>{{ row.full_name }}</span>
                <span [class]="'amount amount--' + tone(row.spent_usd, row.limit_usd)">
                  {{ money(row.spent_usd) }} of {{ money(row.limit_usd) }}
                </span>
              </div>
              <ss-meter
                [value]="share(row.spent_usd, row.limit_usd)"
                [tone]="tone(row.spent_usd, row.limit_usd)"
              />
            </div>
          } @empty {
            <p class="muted">No lecturer spent anything this month.</p>
          }
        </section>
      </div>
    } @else {
      <div class="loading" aria-busy="true" aria-label="Loading costs">
        <span class="loading__row"></span>
        <span class="loading__block"></span>
      </div>
    }
  `,
  styleUrl: './admin-page.css',
})
export class AdminCosts {
  private readonly api = inject(AdminApi);

  private readonly loaded = loadForMonth('costs', (month) => this.api.costs(month));
  protected readonly data = this.loaded.data;
  protected readonly error = this.loaded.error;
  protected readonly money = formatMoney;
  protected readonly pct = percent;

  protected readonly passRate = computed(() => {
    const d = this.data();
    return d?.slides_total ? percent(d.slides_passed / d.slides_total) : '–';
  });
  protected readonly series = computed<DaySeries[]>(() => {
    const days = this.data()?.per_day ?? [];
    const pick = (key: 'lesson_usd' | 'slides_usd' | 'other_usd') =>
      Object.fromEntries(days.map((d) => [d.day, Number(d[key])]));
    const series = [
      { label: 'Interactive lectures', values: pick('lesson_usd') },
      { label: 'Slides', values: pick('slides_usd') },
    ];
    // Spend not linked to a project (deleted since, for example). Shown only when there is some.
    if (days.some((d) => Number(d.other_usd) > 0)) {
      series.push({ label: 'No project', values: pick('other_usd') });
    }
    return series;
  });

  protected plural(count: number, noun: string): string {
    return `${count} ${count === 1 ? noun : noun + 's'}`;
  }

  protected share(spent: string, limit: string): number {
    return Number(limit) ? Number(spent) / Number(limit) : 1;
  }

  protected tone(spent: string, limit: string): 'brand' | 'warn' | 'error' {
    return limitTone(Number(spent), Number(limit));
  }
}
