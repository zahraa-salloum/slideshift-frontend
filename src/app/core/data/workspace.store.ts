import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { Course, CourseCreate, CourseUpdate } from '../models/course.model';
import { UsageSummary } from '../models/usage.model';
import { AccountApi } from './account.api';
import { CoursesApi } from './courses.api';

const COURSE_KEY = 'ss_course';

/**
 * State the app shell shares across pages: the lecturer's courses, the course picked in
 * the course switcher ("All courses" when null) and this month's usage.
 */
@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly coursesApi = inject(CoursesApi);
  private readonly accountApi = inject(AccountApi);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly coursesState = signal<Course[] | null>(null);
  private readonly usageState = signal<UsageSummary | null>(null);
  private readonly selectedId = signal<string | null>(this.readSelected());

  readonly courses = this.coursesState.asReadonly();
  readonly usage = this.usageState.asReadonly();
  readonly selectedCourse = computed(() => {
    const id = this.selectedId();
    return this.coursesState()?.find((c) => c.id === id) ?? null;
  });
  readonly selectedCourseId = computed(() => this.selectedCourse()?.id ?? null);

  loadCourses(): void {
    this.coursesApi.list().subscribe({ next: (c) => this.coursesState.set(c) });
  }

  loadUsage(): void {
    this.accountApi.usage().subscribe({ next: (u) => this.usageState.set(u) });
  }

  createCourse(body: CourseCreate): Observable<Course> {
    return this.coursesApi.create(body).pipe(tap(() => this.loadCourses()));
  }

  /** Change a course's code, name or term; the list shows it at once (row 256). */
  updateCourse(id: string, body: CourseUpdate): Observable<Course> {
    return this.coursesApi
      .update(id, body)
      .pipe(
        tap((course) =>
          this.coursesState.update((list) => list?.map((c) => (c.id === id ? course : c)) ?? list),
        ),
      );
  }

  selectCourse(id: string | null): void {
    this.selectedId.set(id);
    if (!this.isBrowser) return;
    try {
      if (id) localStorage.setItem(COURSE_KEY, id);
      else localStorage.removeItem(COURSE_KEY);
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }

  private readSelected(): string | null {
    if (!this.isBrowser) return null;
    try {
      return localStorage.getItem(COURSE_KEY);
    } catch {
      return null;
    }
  }
}
