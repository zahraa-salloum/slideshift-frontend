import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, map, switchMap, tap } from 'rxjs';

import { AccountApi } from '../../core/data/account.api';
import { toApiError } from '../../core/http/api-error';
import { SearchResults } from '../../core/models/search.model';
import { Alert } from '../../shared/ui/alert/alert';
import { CourseCard } from '../../shared/ui/course-card/course-card';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { ProjectCard } from '../../shared/ui/project-card/project-card';

/** Results for the top bar search, read from ?q= so results can be linked and reloaded. */
@Component({
  selector: 'ss-search-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, CourseCard, EmptyState, ProjectCard],
  template: `
    <header class="page-header">
      <div>
        <h1 class="text-h1">Search results</h1>
        <p aria-live="polite">{{ summary() }}</p>
      </div>
    </header>

    @if (error(); as message) {
      <ss-alert tone="error">{{ message }}</ss-alert>
    } @else if (results(); as r) {
      @if (!r.projects.length && !r.courses.length) {
        <ss-empty-state
          icon="search"
          title="No matches"
          text="Try another word, or check the spelling."
        />
      }
      @if (r.projects.length) {
        <section aria-labelledby="found-projects">
          <h2 id="found-projects" class="text-h2 title">Projects</h2>
          <ul class="card-grid" role="list">
            @for (project of r.projects; track project.id) {
              <li><ss-project-card [project]="project" /></li>
            }
          </ul>
        </section>
      }
      @if (r.courses.length) {
        <section aria-labelledby="found-courses" class="block">
          <h2 id="found-courses" class="text-h2 title">Courses</h2>
          <ul class="card-grid" role="list">
            @for (course of r.courses; track course.id) {
              <li><ss-course-card [course]="course" /></li>
            }
          </ul>
        </section>
      }
    }
  `,
  styles: `
    .title {
      margin-bottom: var(--space-4);
    }
    .block {
      margin-top: var(--space-10);
    }
    .card-grid {
      margin: 0;
    }
  `,
})
export class SearchPage {
  private readonly api = inject(AccountApi);

  protected readonly results = signal<SearchResults | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly summary = signal('');

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(
        map((q) => (q.get('q') ?? '').trim().slice(0, 100)),
        tap((q) => {
          this.results.set(null);
          this.error.set(null);
          this.summary.set(
            q ? `Searching for “${q}”…` : 'Type in the search box to find projects and courses.',
          );
        }),
        switchMap((q) =>
          q
            ? this.api.search(q).pipe(
                catchError((e: unknown) => {
                  this.error.set(toApiError(e).message);
                  return EMPTY;
                }),
              )
            : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.results.set(r);
        const n = r.projects.length + r.courses.length;
        this.summary.set(`${n} ${n === 1 ? 'result' : 'results'} for “${r.query}”`);
      });
  }
}
