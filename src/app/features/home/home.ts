import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { PageMemory } from '../../core/data/page-memory';
import { ProjectsApi } from '../../core/data/projects.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { ApiError, toApiError } from '../../core/http/api-error';
import { Project } from '../../core/models/project.model';
import { firstName, greeting, plural } from '../../shared/utils/format';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { CourseCard } from '../../shared/ui/course-card/course-card';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Icon } from '../../shared/ui/icon/icon';
import { NewCard } from '../../shared/ui/new-card/new-card';
import { ProjectCard } from '../../shared/ui/project-card/project-card';
import { NewCourseDialog } from '../courses/new-course-dialog/new-course-dialog';
import { ProjectActions } from '../projects/project-actions.service';

interface HomeView {
  projects: Project[];
  total: number;
  waiting: number;
}

@Component({
  selector: 'ss-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, CourseCard, EmptyState, Icon, NewCard, ProjectCard],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly projectsApi = inject(ProjectsApi);
  private readonly actions = inject(ProjectActions);
  private readonly dialog = inject(Dialog);
  protected readonly store = inject(WorkspaceStore);
  private readonly memory = inject(PageMemory);

  protected readonly projects = signal<Project[] | null>(null);
  protected readonly total = signal(0);
  private readonly waiting = signal(0);
  protected readonly error = signal<string | null>(null);

  protected readonly name = computed(() => firstName(this.auth.user()?.full_name ?? ''));
  protected readonly isNew = computed(
    () => this.projects()?.length === 0 && this.store.courses()?.length === 0,
  );
  protected readonly title = computed(() =>
    this.isNew() ? `Welcome to SlideShift, ${this.name()}` : `${greeting()}, ${this.name()}`,
  );
  protected readonly subtitle = computed(() => {
    if (this.isNew()) return 'Start with one of your decks. It takes a few minutes.';
    const waiting = this.waiting();
    if (!waiting) return 'Nothing is waiting for your review.';
    return `${plural(waiting, 'project')} ${waiting === 1 ? 'is' : 'are'} waiting for your review.`;
  });
  protected readonly courses = computed(() => (this.store.courses() ?? []).slice(0, 3));

  constructor() {
    // Reload when the course switcher changes.
    effect(() => {
      const courseId = this.store.selectedCourseId();
      untracked(() => this.load(courseId));
    });
  }

  protected newCourse(): void {
    this.dialog.open(NewCourseDialog, { ariaLabel: 'New course' });
  }

  protected rename(project: Project): void {
    this.actions.rename(project).subscribe({
      next: () => this.load(this.store.selectedCourseId()),
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  protected remove(project: Project): void {
    this.actions.remove(project).subscribe({
      next: () => {
        this.load(this.store.selectedCourseId());
        this.store.loadCourses();
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  private load(courseId: string | null): void {
    // What Home showed last time appears at once; the request below refreshes it.
    const key = `home:${courseId ?? 'all'}`;
    const seen = this.memory.recall<HomeView>(key);
    if (seen) this.show(seen);
    this.projectsApi.list({ course_id: courseId, limit: 4, sort: 'last_edited' }).subscribe({
      next: (page) => {
        const view: HomeView = {
          projects: page.items,
          total: page.total,
          // A failed project needs the lecturer too: it said "Nothing is waiting" with 10 failed
          // projects (row 221).
          waiting: page.counts.needs_review + page.counts.failed,
        };
        this.memory.remember(key, view);
        this.show(view);
        this.error.set(null);
      },
      error: (e: ApiError) => this.error.set(toApiError(e).message),
    });
  }

  private show(view: HomeView): void {
    this.projects.set(view.projects);
    this.total.set(view.total);
    this.waiting.set(view.waiting);
  }
}
