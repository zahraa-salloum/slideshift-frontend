import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, filter, of, switchMap, takeWhile, timer } from 'rxjs';

import { ProjectsApi } from '../../core/data/projects.api';
import { WizardApi } from '../../core/data/wizard.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { toApiError } from '../../core/http/api-error';
import { Project } from '../../core/models/project.model';
import { Run, SlideState } from '../../core/models/wizard.model';
import { formatMoney } from '../../shared/utils/format';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/dialog/confirm-dialog';
import { Icon } from '../../shared/ui/icon/icon';
import { IconName } from '../../shared/ui/icon/icons';
import { Logo } from '../../shared/ui/logo/logo';

const POLL_MS = 2000;
const FINISHED = new Set(['done', 'failed', 'cancelled']);
const SHOWN_SLIDES = 24;

interface Phase {
  title: string;
  detail: string;
  state: 'done' | 'working' | 'waiting';
}

const STATE_ICON: Record<SlideState, IconName | null> = {
  waiting: null,
  working: 'loader',
  pass: 'check-circle',
  review: 'alert',
  fail: 'x-circle',
};
const STATE_WORD: Record<SlideState, string> = {
  waiting: 'waiting',
  working: 'in progress',
  pass: 'passed',
  review: 'needs review',
  fail: 'failed',
};

/** Estimated time left from the pace of the slides done so far. */
export function timeLeft(run: Run, now: number = Date.now()): string | null {
  if (!run.started_at || run.done === 0 || run.done >= run.total) return null;
  const elapsed = now - new Date(run.started_at).getTime();
  const minutes = Math.ceil(((elapsed / run.done) * (run.total - run.done)) / 60_000);
  return minutes <= 1 ? 'About a minute left' : `About ${minutes} minutes left`;
}

/**
 * Figma "New project · Processing": progress of the run, step by step and slide by slide.
 * The page can be left: the worker keeps going and the project shows its status.
 */
@Component({
  selector: 'ss-run-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Icon, Logo],
  templateUrl: './run-progress.html',
  styleUrl: './run-progress.css',
})
export class RunProgress {
  /** Route parameter. */
  readonly id = input.required<string>();

  private readonly api = inject(WizardApi);
  private readonly projects = inject(ProjectsApi);
  private readonly dialog = inject(Dialog);
  private readonly title = inject(Title);
  private readonly workspace = inject(WorkspaceStore);

  protected readonly project = signal<Project | null>(null);
  protected readonly run = signal<Run | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly stopping = signal(false);
  protected readonly stateIcon = STATE_ICON;
  protected readonly stateWord = STATE_WORD;
  private poll?: Subscription;

  protected readonly finished = computed(() => FINISHED.has(this.run()?.status ?? ''));
  protected readonly percent = computed(() => {
    const r = this.run();
    if (!r || !r.total) return 0;
    return r.status === 'done' ? 100 : Math.round((r.done / r.total) * 100);
  });
  protected readonly heading = computed(() => {
    const lesson = this.project()?.mode === 'lesson';
    const what = lesson
      ? 'lecture'
      : this.project()?.mode === 'creative' && !this.finished()
        ? 'creative slides'
        : 'slides';
    if (
      this.project()?.mode === 'creative' &&
      !this.finished() &&
      this.run()?.status !== 'queued'
    ) {
      return 'Writing your creative slides';
    }
    switch (this.run()?.status) {
      case 'done':
        return lesson ? 'Your lecture is ready to review' : 'Your slides are ready to review';
      case 'failed':
        return `Building your ${what} failed`;
      case 'cancelled':
        return 'The run was stopped';
      default:
        return `Building your ${what}`;
    }
  });
  protected readonly meta = computed(() => {
    const r = this.run();
    if (!r) return '';
    const parts = [];
    const left = timeLeft(r);
    if (left && !this.finished()) parts.push(left);
    parts.push(`${this.finished() ? 'cost' : 'cost so far'} ${formatMoney(r.cost_usd)}`);
    return parts.join(' · ');
  });
  protected readonly phases = computed<Phase[]>(() => {
    const r = this.run();
    const slides = r?.slides.length ?? 0;
    const checked = r ? r.passed + r.review + r.failed : 0;
    const started = !!r && r.status !== 'queued';
    const done = r?.status === 'done';
    const message = r?.message ?? '';
    const picturing = /AI picture|Sorting picture/.test(message);
    const creative = this.project()?.mode === 'creative';
    const plan = r?.creative;
    const pictures: Phase[] = r?.ai_pictures
      ? [
          {
            title: 'Make AI pictures',
            detail: picturing
              ? message
              : creative
                ? plan
                  ? `${plan.pictures} planned · you allowed up to ${plan.allowed} · they wait for your approval in the editor`
                  : 'Up to the number you allowed · they wait for your approval in the editor'
                : 'Photos and drawings in your look · they wait for your approval in the editor',
            state: done ? 'done' : picturing ? 'working' : 'waiting',
          },
        ]
      : [];
    if (creative) {
      // Creative slides: the new slides are known only once the plan is made.
      return [
        {
          title: 'Plan the new slides',
          detail: plan
            ? `${plan.planned} new slides from ${this.project()?.slide_count ?? ''} · ${plan.placed} of ${plan.lines} lines of text placed`
            : r?.status === 'queued'
              ? 'Waiting for a free worker'
              : message || 'Reading the text of your slides',
          state: plan || done ? 'done' : started ? 'working' : 'waiting',
        },
        {
          title: 'Write and check each slide',
          detail: plan
            ? `${checked} of ${slides} checked · colours, lost or added text, footer, layout`
            : 'After the plan',
          state:
            done || (plan && checked === slides) ? 'done' : checked > 0 ? 'working' : 'waiting',
        },
        ...pictures,
        {
          title: 'Fix what failed',
          detail: 'Automatic fixes first, then one repair by the model',
          state: done ? 'done' : 'waiting',
        },
      ];
    }
    return [
      { title: 'Read the deck', detail: `${slides} slides`, state: 'done' },
      {
        title: this.project()?.mode === 'lesson' ? 'Plan the lecture' : 'Plan the slides',
        detail: r?.status === 'queued' ? 'Waiting for a free worker' : (r?.message ?? ''),
        state: done || checked === slides ? 'done' : started ? 'working' : 'waiting',
      },
      {
        title: 'Build and check each slide',
        detail: `${checked} of ${slides} checked · colours, lost or added text, footer, layout`,
        state: done ? 'done' : checked > 0 ? 'working' : 'waiting',
      },
      ...pictures,
      {
        title: 'Fix what failed',
        detail: 'Automatic fixes first, then one repair by the model',
        state: done ? 'done' : 'waiting',
      },
    ];
  });
  protected readonly shown = computed(() => (this.run()?.slides ?? []).slice(0, SHOWN_SLIDES));
  protected readonly hidden = computed(() =>
    Math.max(0, (this.run()?.slides.length ?? 0) - SHOWN_SLIDES),
  );
  protected readonly counts = computed(() => {
    const slides = this.run()?.slides ?? [];
    const n = (state: SlideState) => slides.filter((s) => s.state === state).length;
    return `${n('pass')} passed · ${n('review')} need review · ${n('fail')} failed · ${n('working')} in progress · ${n('waiting')} waiting`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.poll?.unsubscribe());
    effect(() => {
      const id = this.id();
      untracked(() => this.start(id));
    });
  }

  protected stop(): void {
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialog, {
      data: {
        title: 'Stop the run?',
        message:
          'Slides that are finished stay. Slides that are not finished yet are not built. You pay only for what was already sent.',
        confirmLabel: 'Stop the run',
        danger: true,
      },
      role: 'alertdialog',
      ariaLabel: 'Stop the run',
    });
    ref.closed
      .pipe(
        filter((ok) => ok === true),
        switchMap(() => {
          this.stopping.set(true);
          return this.api.cancelRun(this.id());
        }),
      )
      .subscribe({
        next: (run) => this.run.set(run),
        error: (e: unknown) => {
          this.error.set(toApiError(e).message);
          this.stopping.set(false);
        },
      });
  }

  private start(id: string): void {
    this.poll?.unsubscribe();
    this.projects.get(id).subscribe({
      next: (project) => {
        this.project.set(project);
        this.title.setTitle(`${project.title} · SlideShift`);
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
    this.poll = timer(0, POLL_MS)
      .pipe(
        switchMap(() =>
          this.api.run(id).pipe(
            catchError((e: unknown) => {
              this.error.set(toApiError(e).message);
              return of(null);
            }),
          ),
        ),
        filter((run): run is Run => run !== null),
        takeWhile((run) => !FINISHED.has(run.status), true),
      )
      .subscribe((run) => {
        this.error.set(null);
        this.run.set(run);
        if (FINISHED.has(run.status)) {
          this.workspace.loadUsage();
          this.projects.get(id).subscribe((p) => this.project.set(p));
        }
      });
  }
}
