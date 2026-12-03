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
import { Project, projectLink } from '../../core/models/project.model';
import { Run, SlideState } from '../../core/models/wizard.model';
import { formatMoney } from '../../shared/utils/format';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/dialog/confirm-dialog';
import { Icon } from '../../shared/ui/icon/icon';
import { IconName } from '../../shared/ui/icon/icons';
import { Logo } from '../../shared/ui/logo/logo';

const POLL_MS = 1000;
const FINISHED = new Set(['done', 'failed', 'cancelled']);
const SHOWN_SLIDES = 24;

export interface Phase {
  title: string;
  detail: string;
  state: 'done' | 'working' | 'waiting';
}

const STATE_ICON: Record<SlideState, IconName | null> = {
  waiting: null,
  working: 'loader',
  planned: 'template',
  pass: 'check-circle',
  review: 'alert',
  fail: 'x-circle',
};
const STATE_WORD: Record<SlideState, string> = {
  waiting: 'waiting',
  working: 'in progress',
  planned: 'planned',
  pass: 'passed',
  review: 'needs review',
  fail: 'failed',
};

/**
 * A lecture's steps. It is planned part by part, each part checked and repaired on its own,
 * then the parts are joined into one page that is checked as a whole. It once showed the steps
 * of slides, with nothing moving until all of them finished together (row 211).
 */
/**
 * The figures read and rebuilt before anything is planned (row 313): this ran under "Plan the
 * lecture", so it looked as if the figures were never read first. None when figures are not read.
 */
/**
 * Plan the slides. While the figures are read it waits: it showed "Reading figure n of m"
 * too, so the reading looked like two steps (row 317).
 */
export function planSlidesPhase(r: Run | null): Phase {
  const slides = r?.slides.length ?? 0;
  const checked = r ? r.passed + r.review + r.failed : 0;
  const done = r?.status === 'done';
  const reading = !!r?.figures && r.figures.done < r.figures.total && !done;
  return {
    title: 'Plan the slides',
    detail:
      !r || r.status === 'queued'
        ? 'Waiting for a free worker'
        : reading
          ? 'After the figures'
          : (r.message ?? ''),
    state:
      done || checked === slides
        ? 'done'
        : r && r.status !== 'queued' && !reading
          ? 'working'
          : 'waiting',
  };
}

export function figurePhase(r: Run | null): Phase[] {
  const figures = r?.figures;
  if (!figures || !figures.total) return [];
  const read = figures.done >= figures.total || r?.status === 'done';
  return [
    {
      title: 'Read the figures',
      detail: read
        ? `${figures.total} ${figures.total === 1 ? 'figure' : 'figures'} read, the ones that can be redrawn rebuilt`
        : `${figures.done} of ${figures.total} read · diagrams, charts and code are redrawn`,
      state: read ? 'done' : 'working',
    },
  ];
}

export function lessonPhases(r: Run | null, pictures: Phase[] = []): Phase[] {
  const slides = r?.slides.length ?? 0;
  const lesson = r?.lesson;
  const done = r?.status === 'done';
  const queued = !r || r.status === 'queued';
  const joining = lesson?.stage === 'join' || lesson?.stage === 'done';
  const parts = lesson?.parts ?? 1;
  const doing = lesson?.stage === 'repair' ? 'repairing what failed' : 'planning';
  const reading = !!r?.figures && r.figures.done < r.figures.total && !lesson;
  const planDetail = queued
    ? 'Waiting for a free worker'
    : !lesson
      ? r?.message || 'Planning'
      : joining || done
        ? `${parts === 1 ? 'Planned' : `${parts} parts planned`}, each checked and repaired on its own`
        : parts === 1
          ? `${doing.charAt(0).toUpperCase()}${doing.slice(1)}`
          : `Part ${lesson.part} of ${parts}: ${doing} · ${lesson.done} of ${parts} done`;
  return [
    { title: 'Read the deck', detail: `${slides} slides`, state: 'done' },
    ...figurePhase(r),
    {
      title: parts > 1 ? 'Plan the lecture, part by part' : 'Plan the lecture',
      detail: reading ? 'After the figures' : planDetail,
      state: done || joining ? 'done' : queued || reading ? 'waiting' : 'working',
    },
    {
      title: parts > 1 ? 'Join the parts and check the page' : 'Check the page',
      detail: `${parts > 1 ? `${parts} parts joined into one page, then ` : ''}checked as a whole · colours, lost or added text, layout`,
      state: done ? 'done' : joining ? 'working' : 'waiting',
    },
    ...pictures,
  ];
}

const VIDEO_STEP: Record<string, string> = {
  plan: 'planning the lesson',
  script: 'writing what the voice says',
  voice: 'recording the voice',
  animation: 'animating it',
  video: 'making the MP4',
};
const VIDEO_STAGES = ['plan', 'script', 'voice', 'animation', 'video'];

/** Video mode: one row per chapter, with the step it is on. */
export function videoPhases(r: Run | null): Phase[] {
  const chapters = r?.video?.chapters ?? [];
  if (!chapters.length) {
    return [
      {
        title: 'Find the chapters',
        detail:
          !r || r.status === 'queued'
            ? 'Waiting for a free worker'
            : r.message || 'Reading the book',
        state: r && r.status !== 'queued' ? 'working' : 'waiting',
      },
    ];
  }
  return chapters.map((c) => ({
    title: `Chapter ${c.number}: ${c.title}`,
    detail:
      c.state === 'waiting'
        ? `Pages ${c.first} to ${c.last}`
        : c.state === 'working'
          ? `Pages ${c.first} to ${c.last} · ${VIDEO_STEP[c.stage] ?? 'working'}`
          : c.state === 'pass'
            ? 'Video ready · every check passed'
            : c.state === 'review'
              ? 'Video ready · an explanation waits for your approval'
              : 'No video · see the checks on the video page',
    state: c.state === 'waiting' ? 'waiting' : c.state === 'working' ? 'working' : 'done',
  }));
}

/**
 * How far the run is, in percent. 100 only once the run is done: after the last slide is checked
 * the AI pictures are still being made, and the bar stood at 100% through them (row 246).
 */
export function runPercent(r: Run | null): number {
  if (!r || !r.total) return 0;
  if (r.status === 'done') return 100;
  // Video: each chapter counts as its steps go by, since one chapter takes minutes.
  const chapters = r.video?.chapters ?? [];
  if (chapters.length) {
    const steps = chapters.reduce((sum, c) => {
      if (c.state !== 'waiting' && c.state !== 'working') return sum + 1;
      if (c.state === 'working')
        return sum + Math.max(0, VIDEO_STAGES.indexOf(c.stage)) / VIDEO_STAGES.length;
      return sum;
    }, 0);
    return Math.min(99, Math.round((steps / chapters.length) * 100));
  }
  // A lecture is one result, so done/total stays at 0 of 1 until the end: its parts show the
  // progress instead, with joining and checking the whole page as the last step.
  const share = r.lesson ? r.lesson.done / (r.lesson.parts + 1) : r.done / r.total;
  return Math.min(99, Math.round(share * 100));
}

/** How long the run has been going (or took, once finished): always true, unlike an estimate. */
export function timeTaken(run: Run, now: number = Date.now()): string | null {
  if (!run.started_at) return null;
  const end = run.finished_at ? new Date(run.finished_at).getTime() : now;
  const minutes = Math.round((end - new Date(run.started_at).getTime()) / 60_000);
  const span =
    minutes < 1 ? 'less than a minute' : minutes === 1 ? '1 minute' : `${minutes} minutes`;
  return run.finished_at ? `Took ${span}` : `Running for ${span}`;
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
  protected readonly link = projectLink;
  protected readonly stateIcon = STATE_ICON;
  protected readonly stateWord = STATE_WORD;
  private poll?: Subscription;

  protected readonly finished = computed(() => FINISHED.has(this.run()?.status ?? ''));
  protected readonly percent = computed(() => runPercent(this.run()));
  protected readonly heading = computed(() => {
    if (this.project()?.mode === 'video') {
      switch (this.run()?.status) {
        case 'done':
          return 'Your videos are ready to watch';
        case 'failed':
          return 'Making your videos failed';
        case 'cancelled':
          return 'The run was stopped';
        default:
          return 'Making your videos';
      }
    }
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
    // The time it has really run, never an estimate: the estimate said 122 minutes for two short chapters.
    const taken = timeTaken(r);
    if (taken) parts.push(taken);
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
    if (this.project()?.mode === 'video') return videoPhases(r);
    if (this.project()?.mode === 'lesson') return lessonPhases(r, pictures);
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
      ...figurePhase(r),
      planSlidesPhase(r),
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
    // A lecture checks its slides when the parts are joined: until then they are planned (row 214).
    const planned = n('planned') ? `${n('planned')} planned · ` : '';
    return `${planned}${n('pass')} passed · ${n('review')} need review · ${n('fail')} failed · ${n('working')} in progress · ${n('waiting')} waiting`;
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
