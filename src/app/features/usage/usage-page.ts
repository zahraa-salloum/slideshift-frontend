import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AccountApi } from '../../core/data/account.api';
import { PageMemory } from '../../core/data/page-memory';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { ApiError } from '../../core/http/api-error';
import { UsageDetails } from '../../core/models/usage.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { DayChart, DaySeries } from '../../shared/ui/day-chart/day-chart';
import { Icon } from '../../shared/ui/icon/icon';
import { Meter, limitTone } from '../../shared/ui/meter/meter';
import { StatCard } from '../../shared/ui/stat-card/stat-card';
import { formatMoney, formatResetDate } from '../../shared/utils/format';

const USAGE_KEY = 'usage';
const MODE_LABEL = {
  slides: 'Slides',
  pdf_slides: 'PDF to slides',
  lesson: 'Interactive lecture',
  creative: 'Creative slides',
  video: 'Video',
} as const;

/** Figma "Usage and plan": this month's spend, what it bought, where it went, and plans. */
@Component({
  selector: 'ss-usage-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, DayChart, Icon, Meter, StatCard],
  templateUrl: './usage-page.html',
  styleUrl: './usage-page.css',
})
export class UsagePage {
  private readonly api = inject(AccountApi);
  private readonly workspace = inject(WorkspaceStore);
  private readonly memory = inject(PageMemory);

  /** What this page showed last time, at once; the request in the constructor refreshes it. */
  protected readonly data = signal<UsageDetails | null>(this.memory.recall(USAGE_KEY));
  protected readonly error = signal<string | null>(null);
  protected readonly planNote = signal(false);
  protected readonly money = formatMoney;
  protected readonly modeLabel = MODE_LABEL;

  protected readonly month = computed(() => this.data()?.month_start.slice(0, 7) ?? '');
  protected readonly monthName = computed(() => {
    const start = this.data()?.month_start;
    if (!start) return '';
    const [year, month] = start.split('-').map(Number);
    return new Intl.DateTimeFormat('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  });
  protected readonly spent = computed(() => Number(this.data()?.summary.spent_usd ?? 0));
  protected readonly limit = computed(() => Number(this.data()?.summary.limit_usd ?? 0));
  protected readonly share = computed(() => (this.limit() ? this.spent() / this.limit() : 0));
  protected readonly tone = computed(() => limitTone(this.spent(), this.limit()));
  protected readonly left = computed(() => Math.max(0, this.limit() - this.spent()).toFixed(2));
  protected readonly resets = computed(() => {
    const date = this.data()?.summary.resets_on;
    return date ? `${formatResetDate(date)} ${date.slice(0, 4)}` : '';
  });
  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly series = computed<DaySeries[]>(() => [
    {
      label: 'Spend',
      values: Object.fromEntries(
        (this.data()?.per_day ?? []).map((d) => [d.day, Number(d.cost_usd)]),
      ),
    },
  ]);
  protected readonly totalRuns = computed(() =>
    (this.data()?.per_project ?? []).reduce((sum, p) => sum + p.runs, 0),
  );

  constructor() {
    this.api.usageDetails().subscribe({
      next: (data) => {
        this.memory.remember(USAGE_KEY, data);
        this.data.set(data);
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
    // Keep the sidebar meter in step with this page.
    this.workspace.loadUsage();
  }

  protected percent(): string {
    return `${Math.round(this.share() * 100)}% used`;
  }
}
