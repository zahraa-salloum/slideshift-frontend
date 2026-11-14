import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, switchMap, tap } from 'rxjs';

import { AdminApi } from '../../core/data/admin.api';
import { toApiError } from '../../core/http/api-error';
import { MONTH_PATTERN, thisMonth } from './admin-format';

/** Memory key of the model settings, shown by the Models and Users tabs. */
export const SETTINGS_KEY = 'settings';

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

  /**
   * The last data each tab showed during this visit. Going back to a tab shows it at once
   * while a fresh copy loads, instead of an empty page that fills in a moment later.
   */
  private readonly memory = new Map<string, unknown>();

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

  recall<T>(key: string): T | null {
    return (this.memory.get(key) as T | undefined) ?? null;
  }

  remember(key: string, value: unknown): void {
    if (value === null) this.memory.delete(key);
    else this.memory.set(key, value);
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
 * previous one, so a slow old reply never replaces a newer one. What the tab showed last for
 * that month (`key` names the tab) appears at once and is then refreshed; while a month not
 * seen yet loads, the previous one stays on screen. Call in a field initializer.
 */
export function loadForMonth<T>(
  key: string,
  fetch: (month: string) => Observable<T>,
): {
  data: Signal<T | null>;
  error: Signal<string | null>;
} {
  const context = inject(AdminContext);
  const memoryKey = (month: string) => `${key}:${month}`;
  const data = signal<T | null>(context.recall<T>(memoryKey(context.month())));
  const error = signal<string | null>(null);
  toObservable(context.month)
    .pipe(
      tap((month) => {
        error.set(null);
        const remembered = context.recall<T>(memoryKey(month));
        if (remembered !== null) data.set(remembered);
      }),
      switchMap((month) =>
        fetch(month).pipe(
          map((value) => ({ month, value })),
          catchError((e: unknown) => {
            error.set(toApiError(e).message);
            return EMPTY;
          }),
        ),
      ),
      takeUntilDestroyed(),
    )
    .subscribe(({ month, value }) => {
      context.remember(memoryKey(month), value);
      data.set(value);
    });
  return { data: data.asReadonly(), error: error.asReadonly() };
}
