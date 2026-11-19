import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Dialog } from '@angular/cdk/dialog';
import { Router, RouterLink } from '@angular/router';
import { filter, forkJoin, switchMap } from 'rxjs';

import { CoursesApi } from '../../../core/data/courses.api';
import { TemplatesApi } from '../../../core/data/templates.api';
import { ProjectsApi } from '../../../core/data/projects.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { toApiError } from '../../../core/http/api-error';
import { Course, DEFAULT_CREATIVE, THEME_LABEL } from '../../../core/models/course.model';
import { Project } from '../../../core/models/project.model';
import { templateName } from '../../../core/models/template.model';
import { plural } from '../../../shared/utils/format';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/dialog/confirm-dialog';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { LoadMore } from '../../../shared/ui/load-more/load-more';
import { ProjectCard } from '../../../shared/ui/project-card/project-card';
import { ProjectActions } from '../../projects/project-actions.service';

/** Projects loaded at a time; more come as the list is scrolled to its end (row 219). */
const PAGE = 12;

const CHANGE = { faithful: 'Faithful', light: 'Light changes', rich: 'Rich changes' };

/** Figma "Course · CMPS 200": the course defaults and its projects. */
@Component({
  selector: 'ss-course-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, EmptyState, Icon, IconButton, LoadMore, ProjectCard],
  templateUrl: './course-detail.html',
  styleUrl: './course-detail.css',
})
export class CourseDetail {
  /** Route parameter, bound by the router. */
  readonly id = input.required<string>();

  private readonly coursesApi = inject(CoursesApi);
  private readonly projectsApi = inject(ProjectsApi);
  private readonly actions = inject(ProjectActions);
  private readonly title = inject(Title);
  private readonly store = inject(WorkspaceStore);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);

  protected readonly course = signal<Course | null>(null);
  protected readonly projects = signal<Project[]>([]);
  /** How many projects the course has, so the list knows when all are loaded. */
  protected readonly total = signal(0);
  protected readonly loadingMore = signal(false);
  protected readonly hasMore = computed(() => this.projects().length < this.total());
  protected readonly error = signal<string | null>(null);
  protected readonly notFound = signal(false);
  /** Why the course could not be deleted (a project still being made), shown over the page. */
  protected readonly deleteError = signal<string | null>(null);

  protected readonly subtitle = computed(() => {
    const c = this.course();
    return c ? `${c.name} · ${c.term} · ${plural(c.project_count, 'project')}` : '';
  });
  private readonly templatesApi = inject(TemplatesApi);
  private readonly slideTemplates = toSignal(this.templatesApi.list('slides'), {
    initialValue: [],
  });
  private readonly lessonTemplates = toSignal(this.templatesApi.list('lesson'), {
    initialValue: [],
  });
  protected readonly defaults = computed(() => {
    const d = this.course()?.defaults;
    if (!d) return null;
    return {
      slides: `${templateName(d.slides_look, this.slideTemplates())} template`,
      slidesNote: `${CHANGE[d.slides_change_level]} · figures ${
        d.figure_mode === 'keep' ? 'as pictures' : 'redrawn'
      }${d.slides_pictures?.mode === 'replace' ? ' · AI pictures' : ''}${
        d.slides_footer === 'course' ? ' · course in the footer' : ''
      }`,
      lesson: `${templateName(d.lesson_template, this.lessonTemplates())} template`,
      lessonNote: [
        d.keep_slide_structure ? 'keep slides' : 'regroup slides',
        (d.lesson_figure_mode ?? d.figure_mode) === 'keep'
          ? 'figures as pictures'
          : 'figures redrawn',
        ...(d.lesson_pictures?.mode === 'replace' ? ['AI pictures'] : []),
      ].join(' · '),
      creativeNote: creativeNote({ ...DEFAULT_CREATIVE, ...(d.creative ?? {}) }),
      font: d.font,
    };
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  protected loadMore(): void {
    const course = this.course();
    if (!course || this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.projectsApi
      .list({ course_id: course.id, limit: PAGE, offset: this.projects().length })
      .subscribe({
        next: (page) => {
          const known = new Set(this.projects().map((p) => p.id));
          this.projects.update((list) => [...list, ...page.items.filter((p) => !known.has(p.id))]);
          this.total.set(page.total);
          this.loadingMore.set(false);
        },
        error: (e: unknown) => {
          this.loadingMore.set(false);
          this.error.set(toApiError(e).message);
        },
      });
  }

  protected rename(project: Project): void {
    this.actions.rename(project).subscribe({
      next: () => this.load(this.id(), this.projects().length),
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  protected remove(project: Project): void {
    this.actions.remove(project).subscribe({
      next: () => {
        this.load(this.id(), this.projects().length);
        this.store.loadCourses();
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  /** Asks first, then deletes the course with its projects and goes back to the course list. */
  protected deleteCourse(): void {
    const c = this.course();
    if (!c) return;
    this.deleteError.set(null);
    const projects = c.project_count
      ? ` and its ${plural(c.project_count, 'project')}, with their slides, lectures and edits,`
      : '';
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialog, {
      data: {
        title: `Delete ${c.code}?`,
        message: `${c.code} · ${c.name}${projects} will be deleted. This can not be undone.`,
        confirmLabel: 'Delete course',
        danger: true,
      },
      role: 'alertdialog',
      ariaLabel: 'Delete course',
    });
    ref.closed
      .pipe(
        filter((ok) => ok === true),
        switchMap(() => this.coursesApi.delete(c.id)),
      )
      .subscribe({
        next: () => {
          this.store.loadCourses();
          void this.router.navigate(['/courses']);
        },
        error: (e: unknown) => this.deleteError.set(toApiError(e).message),
      });
  }

  /** The course and its first projects; after a rename or delete, as many as were shown. */
  private load(id: string, count = PAGE): void {
    forkJoin({
      course: this.coursesApi.get(id),
      page: this.projectsApi.list({ course_id: id, limit: Math.min(100, Math.max(PAGE, count)) }),
    }).subscribe({
      next: ({ course, page }) => {
        this.course.set(course);
        this.projects.set(page.items);
        this.total.set(page.total);
        this.title.setTitle(`${course.code} · SlideShift`);
        this.notFound.set(false);
        this.error.set(null);
      },
      error: (e: unknown) => {
        const err = toApiError(e);
        if (err.status === 404 || err.status === 422) this.notFound.set(true);
        else this.error.set(err.message);
      },
    });
  }
}

/** Creative slides in one line: "Keep almost all text · AI decides the count · up to 8 AI pictures, Flat illustration". */
function creativeNote(c: typeof DEFAULT_CREATIVE): string {
  return [
    c.text === 'most' ? 'keep almost all text' : 'keep the main points',
    c.slide_count === null ? 'AI decides the count' : `about ${c.slide_count} slides`,
    c.pictures ? `up to ${c.pictures} AI pictures, ${THEME_LABEL[c.theme]}` : 'no AI pictures',
  ].join(' · ');
}
