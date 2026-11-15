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
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { CoursesApi } from '../../../core/data/courses.api';
import { ProjectsApi } from '../../../core/data/projects.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { toApiError } from '../../../core/http/api-error';
import { Course } from '../../../core/models/course.model';
import { Project } from '../../../core/models/project.model';
import { plural } from '../../../shared/utils/format';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProjectCard } from '../../../shared/ui/project-card/project-card';
import { ProjectActions } from '../../projects/project-actions.service';

const LOOK = { classic: 'Classic look', modern: 'Modern look', minimal: 'Minimal look' };
const TEMPLATE = { classic: 'Classic template', cards: 'Cards template', story: 'Story template' };
const CHANGE = { faithful: 'Faithful', light: 'Light changes', rich: 'Rich changes' };

/** Figma "Course · CMPS 200": the course defaults and its projects. */
@Component({
  selector: 'ss-course-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, EmptyState, Icon, ProjectCard],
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

  protected readonly course = signal<Course | null>(null);
  protected readonly projects = signal<Project[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly notFound = signal(false);

  protected readonly subtitle = computed(() => {
    const c = this.course();
    return c ? `${c.name} · ${c.term} · ${plural(c.project_count, 'project')}` : '';
  });
  protected readonly defaults = computed(() => {
    const d = this.course()?.defaults;
    if (!d) return null;
    return {
      slides: LOOK[d.slides_look],
      slidesNote: `${CHANGE[d.slides_change_level]} · figures ${
        d.figure_mode === 'keep' ? 'as pictures' : 'redrawn'
      }${d.slides_pictures?.mode === 'replace' ? ' · AI pictures' : ''}`,
      lesson: TEMPLATE[d.lesson_template],
      lessonNote: [
        d.lesson_page_style === 'scroll' ? 'Scrolling page' : 'Slides',
        d.keep_slide_structure ? 'keep slides' : 'regroup slides',
        d.include_quiz ? 'quiz' : 'no quiz',
        (d.lesson_figure_mode ?? d.figure_mode) === 'keep'
          ? 'figures as pictures'
          : 'figures redrawn',
        ...(d.lesson_pictures?.mode === 'replace' ? ['AI pictures'] : []),
      ].join(' · '),
      font: d.font,
    };
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  protected rename(project: Project): void {
    this.actions.rename(project).subscribe({
      next: () => this.load(this.id()),
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  protected remove(project: Project): void {
    this.actions.remove(project).subscribe({
      next: () => {
        this.load(this.id());
        this.store.loadCourses();
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  private load(id: string): void {
    forkJoin({
      course: this.coursesApi.get(id),
      page: this.projectsApi.list({ course_id: id, limit: 4 }),
    }).subscribe({
      next: ({ course, page }) => {
        this.course.set(course);
        this.projects.set(page.items);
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
