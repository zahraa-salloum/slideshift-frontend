import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, debounceTime, map, switchMap, tap } from 'rxjs';

import { AdminApi } from '../../core/data/admin.api';
import { toApiError } from '../../core/http/api-error';
import { ResultFilter, RunFilters, RunPage } from '../../core/models/admin.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Dropdown, DropdownOption } from '../../shared/ui/dropdown/dropdown';
import { Icon } from '../../shared/ui/icon/icon';
import { ToneTag } from '../../shared/ui/tone-tag/tone-tag';
import { formatMoney } from '../../shared/utils/format';
import { rememberSpot, restoreSpot } from '../../shared/utils/list-spot';
import { AdminContext } from './admin-context';
import { duration, monthLabel, when } from './admin-format';

const RESULTS: { value: ResultFilter; label: string }[] = [
  { value: 'passed', label: 'Passed' },
  { value: 'review', label: 'Needs review' },
  { value: 'failed', label: 'Failed' },
  { value: 'stopped', label: 'Stopped' },
  { value: 'running', label: 'Running or waiting' },
];
const MODE = { slides: 'Slides', lesson: 'Lecture' } as const;

const runsKey = (month: string, filters: RunFilters) => `runs:${month}:${JSON.stringify(filters)}`;

/** Figma "Admin · Runs": every run with its result, cost and time. Filters live in the URL. */
@Component({
  selector: 'ss-admin-runs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Dropdown, Icon, ToneTag],
  templateUrl: './admin-runs.html',
  styleUrls: ['./admin-page.css', './admin-runs.css'],
})
export class AdminRuns {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly context = inject(AdminContext);
  private readonly injector = inject(Injector);

  protected readonly mode = MODE;
  protected readonly resultOptions: DropdownOption[] = [
    { value: '', label: 'All results' },
    ...RESULTS,
  ];
  protected readonly modeOptions: DropdownOption[] = [
    { value: '', label: 'All modes' },
    { value: 'slides', label: 'Slides' },
    { value: 'lesson', label: 'Lectures' },
  ];
  protected readonly lecturerOptions = computed<DropdownOption[]>(() => [
    { value: '', label: 'All lecturers' },
    ...(this.data()?.lecturers ?? []).map((o) => ({ value: o.id, label: o.label })),
  ]);
  protected readonly modelOptions = computed<DropdownOption[]>(() => [
    { value: '', label: 'All models' },
    ...(this.data()?.models ?? []).map((o) => ({ value: o.id, label: o.label })),
  ]);
  protected readonly money = formatMoney;
  protected readonly time = duration;
  protected readonly started = when;

  protected readonly filters = toSignal(
    this.route.queryParamMap.pipe(
      map((p): RunFilters => ({
        q: p.get('q') ?? '',
        result: (p.get('result') as ResultFilter | null) ?? '',
        mode: (p.get('mode') as 'slides' | 'lesson' | null) ?? '',
        owner: p.get('owner') ?? '',
        model: p.get('model') ?? '',
        page: Math.max(1, Number(p.get('page')) || 1),
      })),
    ),
    { initialValue: { page: 1 } as RunFilters },
  );
  protected readonly data = signal<RunPage | null>(
    this.context.recall<RunPage>(runsKey(this.context.month(), this.filters())),
  );
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly pages = computed(() => {
    const d = this.data();
    return d ? Math.max(1, Math.ceil(d.total / d.page_size)) : 1;
  });
  protected readonly range = computed(() => {
    const d = this.data();
    if (!d || !d.total) return '';
    const first = (d.page - 1) * d.page_size + 1;
    return `Showing ${first} to ${first + d.items.length - 1} of ${d.total}`;
  });
  protected readonly monthName = computed(() => monthLabel(this.context.month()).split(' ')[0]);

  constructor() {
    const query = computed(() => ({ month: this.context.month(), filters: this.filters() }));
    toObservable(query)
      .pipe(
        debounceTime(150), // typing in the search box
        tap(({ month, filters }) => {
          this.loading.set(true);
          this.error.set(null);
          const remembered = this.context.recall<RunPage>(runsKey(month, filters));
          if (remembered) {
            this.data.set(remembered);
            restoreSpot('admin-runs', this.injector);
          }
        }),
        switchMap(({ month, filters }) =>
          this.api.runs(month, filters).pipe(
            tap((page) => this.context.remember(runsKey(month, filters), page)),
            catchError((e: unknown) => {
              this.error.set(toApiError(e).message);
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.data.set(page);
        this.loading.set(false);
        restoreSpot('admin-runs', this.injector);
      });
  }

  /** Opening a run: back from it comes to this row, with these filters and page (row 325). */
  protected remember(id: string, event: Event): void {
    rememberSpot('admin-runs', this.router.url, id, event);
  }

  protected search(event: Event): void {
    this.setValue('q', (event.target as HTMLInputElement).value);
  }

  protected setValue(key: keyof RunFilters, raw: string): void {
    const value = raw.slice(0, 100);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null, page: null },
      queryParamsHandling: 'merge',
      replaceUrl: key === 'q',
    });
  }

  protected goTo(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page > 1 ? page : null },
      queryParamsHandling: 'merge',
    });
  }
}
