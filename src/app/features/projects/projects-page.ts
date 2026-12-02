import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, map } from 'rxjs';

import { PageMemory } from '../../core/data/page-memory';
import { ProjectsApi } from '../../core/data/projects.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { toApiError } from '../../core/http/api-error';
import {
  Project,
  ProjectMode,
  ProjectSort,
  ProjectStatus,
  StatusCounts,
} from '../../core/models/project.model';
import { plural } from '../../shared/utils/format';
import { Alert } from '../../shared/ui/alert/alert';
import { Dropdown, DropdownOption } from '../../shared/ui/dropdown/dropdown';
import { Button } from '../../shared/ui/button/button';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Icon } from '../../shared/ui/icon/icon';
import { LoadMore } from '../../shared/ui/load-more/load-more';
import { ProjectCard } from '../../shared/ui/project-card/project-card';
import { ProjectActions } from './project-actions.service';

const PAGE_SIZE = 12;
const STATUSES: ProjectStatus[] = ['needs_review', 'processing', 'ready', 'failed'];
const MODES: ProjectMode[] = ['slides', 'pdf_slides', 'lesson', 'creative', 'video'];
const SORTS: ProjectSort[] = ['last_edited', 'created', 'title'];

interface Filters {
  status: ProjectStatus | null;
  mode: ProjectMode | null;
  sort: ProjectSort;
  view: 'grid' | 'list';
}

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return allowed.includes(value as T) ? (value as T) : null;
}

interface ProjectsView {
  items: Project[];
  total: number;
  counts: StatusCounts;
  courseCount: number;
}

/**
 * Figma "My projects". Filters live in the URL (?status=ready&mode=lesson&view=list), so
 * the back button, reloads and shared links keep them. Unknown values are ignored.
 */
@Component({
  selector: 'ss-projects-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Dropdown, EmptyState, Icon, LoadMore, ProjectCard],
  templateUrl: './projects-page.html',
  styleUrl: './projects-page.css',
})
export class ProjectsPage {
  private readonly api = inject(ProjectsApi);
  private readonly actions = inject(ProjectActions);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly store = inject(WorkspaceStore);
  private readonly memory = inject(PageMemory);

  protected readonly filters = toSignal(
    this.route.queryParamMap.pipe(
      map((q): Filters => ({
        status: pick(q.get('status'), STATUSES),
        mode: pick(q.get('mode'), MODES),
        sort: pick(q.get('sort'), SORTS) ?? 'last_edited',
        view: q.get('view') === 'list' ? 'list' : 'grid',
      })),
    ),
    { requireSync: true },
  );

  protected readonly items = signal<Project[] | null>(null);
  protected readonly total = signal(0);
  protected readonly counts = signal<StatusCounts | null>(null);
  protected readonly courseCount = signal(0);
  protected readonly loadingMore = signal(false);
  /** A new tab or filter is loading; the old cards stay on screen until it arrives. */
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly tabs = computed(() => {
    const c = this.counts();
    const n = (k: keyof StatusCounts) => c?.[k] ?? 0;
    return [
      { status: null, label: 'All', count: n('all') },
      { status: 'needs_review' as const, label: 'Needs review', count: n('needs_review') },
      { status: 'processing' as const, label: 'Processing', count: n('processing') },
      { status: 'ready' as const, label: 'Ready', count: n('ready') },
      { status: 'failed' as const, label: 'Failed', count: n('failed') },
    ];
  });
  protected readonly subtitle = computed(() => {
    // Before the first reply nothing is known; a blank line keeps the height, not "No projects".
    if (!this.counts()) return ' ';
    const all = this.counts()?.all ?? 0;
    if (!all) return 'No projects yet';
    return `${plural(all, 'project')} in ${plural(this.courseCount(), 'course')}`;
  });
  protected readonly hasProjects = computed(() => (this.counts()?.all ?? 0) > 0);

  private request: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
    // Reload whenever the URL filters or the course switcher change.
    effect(() => {
      this.filters();
      this.store.selectedCourseId();
      untracked(() => this.reload());
    });
  }

  protected setFilter(change: Partial<Filters>): void {
    const next = { ...this.filters(), ...change };
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        status: next.status,
        mode: next.mode,
        sort: next.sort === 'last_edited' ? null : next.sort,
        view: next.view === 'grid' ? null : next.view,
      },
    });
  }

  protected readonly modeOptions: DropdownOption[] = [
    { value: '', label: 'All modes' },
    { value: 'slides', label: 'Slides' },
    { value: 'pdf_slides', label: 'PDF to slides' },
    { value: 'lesson', label: 'Interactive lecture' },
    { value: 'video', label: 'Video' },
  ];
  protected readonly sortOptions: DropdownOption[] = [
    { value: 'last_edited', label: 'Last edited' },
    { value: 'created', label: 'Newest' },
    { value: 'title', label: 'Name' },
  ];

  protected onSelect(kind: 'mode' | 'sort', value: string): void {
    if (kind === 'mode') this.setFilter({ mode: pick(value, MODES) });
    else this.setFilter({ sort: pick(value, SORTS) ?? 'last_edited' });
  }

  /** The end of the list came into view: the next projects (row 220). */
  protected showMore(): void {
    if (this.loadingMore()) return;
    this.loadingMore.set(true);
    this.fetch(this.items()?.length ?? 0, true);
  }

  protected rename(project: Project): void {
    this.actions.rename(project).subscribe({
      next: (updated) => {
        this.items.update((list) => list?.map((p) => (p.id === updated.id ? updated : p)) ?? null);
        this.memory.remember(this.memoryKey(), null); // remembered with the old name
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  protected remove(project: Project): void {
    this.actions.remove(project).subscribe({
      next: () => {
        this.reload();
        this.store.loadCourses();
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  /**
   * Keeps the cards already shown instead of going back to the loading skeleton, so switching
   * tabs does not flash. The skeleton is only for the very first load.
   */
  private reload(): void {
    // What this list showed last time appears at once; the request below refreshes it.
    const seen = this.memory.recall<ProjectsView>(this.memoryKey());
    if (seen) this.show(seen);
    this.refreshing.set(true);
    this.fetch(0, false);
  }

  private memoryKey(): string {
    const course = this.store.selectedCourseId() ?? 'all';
    return `projects:${course}:${JSON.stringify(this.filters())}`;
  }

  private show(view: ProjectsView): void {
    this.items.set(view.items);
    this.total.set(view.total);
    this.counts.set(view.counts);
    this.courseCount.set(view.courseCount);
  }

  private fetch(offset: number, append: boolean): void {
    const f = this.filters();
    const key = this.memoryKey();
    // Only the latest request counts: a slow reply for the tab just left must not land.
    this.request?.unsubscribe();
    this.request = this.api
      .list({
        course_id: this.store.selectedCourseId(),
        status: f.status,
        mode: f.mode,
        sort: f.sort,
        limit: PAGE_SIZE,
        offset,
      })
      .subscribe({
        next: (page) => {
          const view: ProjectsView = {
            items: append ? [...(this.items() ?? []), ...page.items] : page.items,
            total: page.total,
            counts: page.counts,
            courseCount: page.course_count,
          };
          if (!append) this.memory.remember(key, view);
          this.show(view);
          this.error.set(null);
          this.loadingMore.set(false);
          this.refreshing.set(false);
        },
        error: (e: unknown) => {
          this.error.set(toApiError(e).message);
          this.items.update((list) => list ?? []);
          this.loadingMore.set(false);
          this.refreshing.set(false);
        },
      });
  }
}
