import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AdminApi } from '../../core/data/admin.api';
import { ApiError } from '../../core/http/api-error';
import { RunDetail } from '../../core/models/admin.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { StatCard } from '../../shared/ui/stat-card/stat-card';
import { ToneTag } from '../../shared/ui/tone-tag/tone-tag';
import { formatMoney } from '../../shared/utils/format';
import { spotUrl } from '../../shared/utils/list-spot';
import { duration, tokens } from './admin-format';

const MODE = { slides: 'Slides', lesson: 'Interactive lecture' } as const;

/** Figma "Admin · Run details": cost, tokens, time, where the time went, every attempt. */
@Component({
  selector: 'ss-admin-run-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Icon, StatCard, ToneTag],
  templateUrl: './admin-run-detail.html',
  styleUrls: ['./admin-page.css', './admin-run-detail.css'],
})
export class AdminRunDetail {
  private readonly api = inject(AdminApi);
  private readonly document = inject(DOCUMENT);

  /** From the route (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly router = inject(Router);
  /** Back to the runs list with the filters and page this run was opened from (row 325). */
  protected readonly back = computed(() =>
    this.router.parseUrl(spotUrl('admin-runs', this.id(), '/admin/runs')),
  );

  protected readonly run = signal<RunDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly downloadError = signal<string | null>(null);
  protected readonly downloading = signal(false);
  protected readonly money = formatMoney;
  protected readonly tokens = tokens;
  protected readonly time = duration;
  protected readonly mode = MODE;

  protected readonly started = computed(() => {
    const run = this.run();
    return run
      ? new Date(run.created_at).toLocaleString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  });
  protected readonly segments = computed(() => {
    const parts = this.run()?.time ?? [];
    const total = parts.reduce((sum, p) => sum + p.seconds, 0);
    return parts
      .filter((p) => p.seconds > 0)
      .map((p) => ({ ...p, share: total ? p.seconds / total : 0 }));
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.error.set(null);
      this.api.run(id).subscribe({
        next: (run) => this.run.set(run),
        error: (e: ApiError) => this.error.set(e.message),
      });
    });
  }

  protected pct(share: number): string {
    return `${Math.round(share * 100)}%`;
  }

  /** The file needs the access token, so it is fetched and then handed to the browser. */
  protected download(run: RunDetail): void {
    this.downloading.set(true);
    this.downloadError.set(null);
    this.api.runFile(run.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = `run-${run.short_id}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.downloading.set(false);
      },
      error: (e: ApiError) => {
        this.downloading.set(false);
        this.downloadError.set(e.message);
      },
    });
  }
}
