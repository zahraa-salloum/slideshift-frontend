import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map, startWith, switchMap } from 'rxjs';

import { CoursesApi } from '../../core/data/courses.api';
import { WizardApi } from '../../core/data/wizard.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { toApiError } from '../../core/http/api-error';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { Logo } from '../../shared/ui/logo/logo';
import { STEPS, StepId, WizardStore } from './wizard.store';

/** "/projects/new/look?x=1" gives "look". Anything unknown is the first step. */
export function stepFromUrl(url: string): StepId {
  const last = url.split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '';
  return STEPS.find((s) => s.id === last)?.id ?? 'mode';
}

/**
 * Figma "New project": header with Cancel, the six step stepper, and a footer with Back,
 * "Step n of 6" and one primary action. Each step is its own route, so the browser's back
 * button and reloads behave as people expect.
 */
@Component({
  selector: 'ss-wizard-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Alert, Button, Icon, Logo],
  templateUrl: './wizard-layout.html',
  styleUrl: './wizard-layout.css',
})
export class WizardLayout {
  protected readonly store = inject(WizardStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(WizardApi);
  private readonly workspace = inject(WorkspaceStore);
  private readonly courses = inject(CoursesApi);

  /** A video is made of chapters, so its third step is named for them. */
  protected readonly steps = computed(() => {
    if (this.store.mode() !== 'video') return STEPS;
    const labels: Partial<Record<StepId, string>> = { slides: 'Chapters', look: 'Video setup', ai: 'Video options' };
    return STEPS.map((step) => ({ ...step, label: labels[step.id] ?? step.label }));
  });
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly current = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      // From the URL: the child route is not built yet when this first runs.
      map(() => stepFromUrl(this.router.url)),
    ),
    { initialValue: 'mode' as StepId },
  );
  protected readonly index = computed(() => STEPS.findIndex((s) => s.id === this.current()));
  protected readonly heading = computed(() => {
    if (this.store.againOf()) return `Generate again · ${this.store.title()}`;
    return this.index() >= 3 ? `New project · ${this.store.modeLabel()}` : 'New project';
  });
  protected readonly canContinue = computed(() => {
    const step = this.current();
    if (step === 'mode') return true;
    if (step === 'upload') return this.store.firstIncomplete() !== 'upload';
    if (step === 'slides') return this.store.selectedCount() > 0 && !this.store.pptxInPdfMode();
    return true;
  });
  /** Colours that are hard to read are the lecturer's choice: the warning stays, the button says so. */
  protected readonly continueLabel = computed(() =>
    this.current() === 'look' && this.store.mode() !== 'video' && this.store.colorsReadable() === false
      ? 'Continue anyway'
      : 'Continue',
  );
  protected readonly startLabel = computed(() => {
    if (this.store.againOf()) return 'Generate again';
    const mode = this.store.mode();
    if (mode === 'video') return 'Start making the videos';
    return mode === 'lesson' ? 'Start building the lecture' : 'Start building slides';
  });

  constructor() {
    this.workspace.loadCourses();
    // Home and the course page link here with ?mode= and ?course=.
    const query = this.route.snapshot.queryParamMap;
    // "Start a project with this template" on a template's preview: ?template=&kind= (row 231).
    // The address is cleaned at once, so a reload keeps the draft instead of starting it again.
    const template = query.get('template');
    const kind = query.get('kind');
    if (template && (kind === 'slides' || kind === 'lesson')) {
      this.store.startFrom({ kind, id: template });
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { template: null, kind: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
    const mode = query.get('mode');
    if (
      (mode === 'slides' || mode === 'pdf_slides' || mode === 'lesson' || mode === 'video') &&
      this.store.modeAllowed(mode)
    )
      this.store.mode.set(mode);
    // A project started from a course page: that course's saved defaults fill the steps. The
    // course is fetched fresh, so defaults changed a moment ago in its settings are the ones used.
    const course = query.get('course');
    if (course) {
      this.store.courseId.set(course);
      this.courses.get(course).subscribe({ next: (c) => this.store.applyCourse(c) });
    }

    // "Generate again" from a project's menu: ?again=<project id>, with &copy=1 when the project
    // did not fail (the new run becomes a new project).
    const again = query.get('again');
    const asCopy = query.get('copy') === '1';
    if (again && (again !== this.store.againOf() || asCopy !== this.store.againAsCopy()))
      this.loadAgain(again, asCopy);
    else if (!again && this.store.againOf() && this.index() === 0) {
      // A new project started while a "Generate again" draft was saved: start clean.
      this.store.reset();
    }
  }

  private loadAgain(projectId: string, asCopy: boolean): void {
    this.starting.set(true);
    this.api
      .projectSetup(projectId)
      .pipe(
        switchMap((setup) => this.api.deck(setup.deck_id).pipe(map((deck) => ({ setup, deck })))),
      )
      .subscribe({
        next: ({ setup, deck }) => {
          this.store.loadAgain(projectId, setup, deck, asCopy);
          this.starting.set(false);
        },
        error: (e: unknown) => {
          this.error.set(toApiError(e).message);
          this.starting.set(false);
        },
      });
  }

  protected stepState(position: number): 'done' | 'current' | 'upcoming' {
    if (position < this.index()) return 'done';
    return position === this.index() ? 'current' : 'upcoming';
  }

  protected back(): void {
    const previous = STEPS[this.index() - 1];
    if (previous) void this.router.navigate([previous.id], { relativeTo: this.route });
  }

  protected next(): void {
    if (!this.canContinue()) return;
    this.store.save();
    const following = STEPS[this.index() + 1];
    if (following) void this.router.navigate([following.id], { relativeTo: this.route });
  }

  protected cancel(): void {
    this.store.reset();
    void this.router.navigateByUrl('/');
  }

  protected start(): void {
    if (this.starting()) return;
    const missing = this.store.firstIncomplete();
    if (missing) {
      void this.router.navigate([missing], { relativeTo: this.route });
      return;
    }
    this.starting.set(true);
    this.error.set(null);
    const again = this.store.againAsCopy() ? null : this.store.againOf();
    const request = this.store.request();
    const sent = again ? this.api.rerunProject(again, request) : this.api.createProject(request);
    sent.subscribe({
      next: (created) => {
        this.store.reset();
        this.workspace.loadCourses();
        this.workspace.loadUsage();
        void this.router.navigate(['/projects', created.project.id, 'progress'], {
          replaceUrl: true,
        });
      },
      error: (e: unknown) => {
        this.error.set(toApiError(e).message);
        this.starting.set(false);
      },
    });
  }
}
