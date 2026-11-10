import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, switchMap, tap } from 'rxjs';

import { AdminApi } from '../../core/data/admin.api';
import { toApiError } from '../../core/http/api-error';
import { MONTH_PATTERN, thisMonth } from './admin-format';

/**
 * The month every admin tab shows. It lives in the address (?month=2026-10), so a link or a
 * reload keeps it, and tabs carry it over. Provided by the admin route, one per visit.
 */
@Injectable()
export class AdminContext {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  readonly month = signal(thisMonth());
  readonly months = signal<string[]>([thisMonth()]);

  constructor() {
    this.api.months().subscribe({
      next: (m) => {
        const known = new Set([...m.months, this.month()]);
        this.months.set([...known].sort().reverse());
      },
    });
  }

  /** Follow ?month= of the admin route. Anything that is not a month is ignored. */
  follow(route: ActivatedRoute, destroyRef: DestroyRef): void {
    route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((params) => {
      const wanted = params.get('month');
      const month = wanted && MONTH_PATTERN.test(wanted) ? wanted : thisMonth();
      if (month !== this.month()) this.month.set(month);
      if (!this.months().includes(month)) {
        this.months.set([...this.months(), month].sort().reverse());
      }
    });
  }

  select(month: string): void {
    void this.router.navigate([], {
      queryParams: { month: month === thisMonth() ? null : month, page: null },
      queryParamsHandling: 'merge',
    });
  }
}

/**
 * Data of one admin tab for the selected month. A new month cancels the request for the
 * previous one, so a slow old reply never replaces a newer one. Call in a field initializer.
 */
export function loadForMonth<T>(fetch: (month: string) => Observable<T>): {
  data: Signal<T | null>;
  error: Signal<string | null>;
} {
  const context = inject(AdminContext);
  const data = signal<T | null>(null);
  const error = signal<string | null>(null);
  toObservable(context.month)
    .pipe(
      tap(() => error.set(null)),
      switchMap((month) =>
        fetch(month).pipe(
          catchError((e: unknown) => {
            error.set(toApiError(e).message);
            return EMPTY;
          }),
        ),
      ),
      takeUntilDestroyed(),
    )
    .subscribe((value) => data.set(value));
  return { data: data.asReadonly(), error: error.asReadonly() };
}
