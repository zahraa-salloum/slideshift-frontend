import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { AdminApi } from '../../core/data/admin.api';
import { Alert } from '../../shared/ui/alert/alert';
import { StatCard } from '../../shared/ui/stat-card/stat-card';
import { loadForMonth } from './admin-context';
import { lastSeen, percent } from './admin-format';

/** Figma "Admin · Errors": every failure counted by kind, so the worst gets fixed first. */
@Component({
  selector: 'ss-admin-errors',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, StatCard],
  template: `
    @if (error(); as message) {
      <ss-alert tone="error">{{ message }}</ss-alert>
    } @else if (data(); as d) {
      <div class="stat-row">
        <ss-stat-card
          label="Failed model calls"
          [value]="d.failed_calls"
          sub="rate limit, timeout, provider"
        />
        <ss-stat-card
          label="Unusable replies"
          [value]="d.unusable_replies"
          sub="cut off, not valid, wrong shape"
        />
        <ss-stat-card
          label="Fixed by a repair"
          [value]="fixedRate()"
          [tone]="d.repair_needed ? 'ok' : 'plain'"
          [sub]="'of ' + d.repair_needed + ' that failed a check'"
        />
        <ss-stat-card
          label="Runs that failed"
          [value]="d.runs_failed"
          [tone]="d.runs_failed ? 'error' : 'plain'"
          [sub]="'of ' + d.runs_total + ' runs'"
        />
      </div>

      <section class="ss-card ss-card--flush" aria-labelledby="by-kind">
        <div class="ss-card__head"><h2 id="by-kind" class="text-h1">By kind</h2></div>
        @if (d.kinds.length) {
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th scope="col">Kind of error</th>
                  <th scope="col">Group</th>
                  <th scope="col" class="num">Count</th>
                  <th scope="col">Last seen</th>
                  <th scope="col">What happens</th>
                </tr>
              </thead>
              <tbody>
                @for (kind of d.kinds; track kind.kind) {
                  <tr>
                    <td class="strong">{{ kind.label }}</td>
                    <td>{{ kind.group }}</td>
                    <td class="num">{{ kind.count }}</td>
                    <td>{{ seen(kind.last_seen) }}</td>
                    <td>{{ kind.action }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="empty">No errors this month.</p>
        }
      </section>

      <section class="ss-card ss-card--flush" aria-labelledby="fixes">
        <div class="ss-card__head">
          <h2 id="fixes" class="text-h1">Fixes code made on its own</h2>
        </div>
        @if (d.auto_fixes.length) {
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th scope="col">What code did</th>
                  <th scope="col" class="num">Count</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                @for (fix of d.auto_fixes; track fix.kind) {
                  <tr>
                    <td class="strong">{{ fix.label }}</td>
                    <td class="num">{{ fix.count }}</td>
                    <td>{{ fix.why }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="empty">Code did not need to fix anything this month.</p>
        }
      </section>
    } @else {
      <div class="loading" aria-busy="true" aria-label="Loading errors">
        <span class="loading__row"></span>
        <span class="loading__block"></span>
      </div>
    }
  `,
  styleUrl: './admin-page.css',
})
export class AdminErrors {
  private readonly api = inject(AdminApi);

  private readonly loaded = loadForMonth('errors', (month) => this.api.errors(month));
  protected readonly data = this.loaded.data;
  protected readonly error = this.loaded.error;
  protected readonly fixedRate = computed(() => {
    const d = this.data();
    return d?.repair_needed ? percent(d.repair_fixed / d.repair_needed) : '–';
  });

  protected seen(iso: string | null): string {
    return lastSeen(iso);
  }
}
