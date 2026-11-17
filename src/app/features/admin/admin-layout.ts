import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';

import { Dropdown, DropdownOption } from '../../shared/ui/dropdown/dropdown';
import { AdminContext } from './admin-context';
import { monthLabel } from './admin-format';

const TABS = [
  { path: 'costs', label: 'Costs' },
  { path: 'errors', label: 'Errors' },
  { path: 'runs', label: 'Runs' },
  { path: 'users', label: 'Users' },
  { path: 'models', label: 'Models' },
  { path: 'templates', label: 'Templates' },
];

/** Figma "Admin": heading, month, tabs. Each tab is a child route with its description. */
@Component({
  selector: 'ss-admin-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Dropdown],
  template: `
    @if (!bare()) {
      <div class="sticky-top">
        <header class="page-header head">
          <div>
            <h1 class="text-h1">Admin</h1>
            <p>{{ description() }}</p>
          </div>
          @if (monthly()) {
            <ss-dropdown
              class="month"
              label="Month"
              size="sm"
              [options]="monthOptions()"
              [value]="context.month()"
              (valueChange)="context.select($event)"
            />
          }
        </header>
        <nav class="tabs" aria-label="Admin pages">
          @for (tab of tabs; track tab.path) {
            <a
              [routerLink]="tab.path"
              routerLinkActive="tab--on"
              ariaCurrentWhenActive="page"
              queryParamsHandling="preserve"
              class="tab"
              >{{ tab.label }}</a
            >
          }
        </nav>
      </div>
    }
    <router-outlet />
  `,
  styles: `
    :host {
      display: block;
      max-width: 1100px;
    }
    .head {
      align-items: flex-start;
    }
    .month {
      min-width: 170px;
    }
    .tabs {
      display: flex;
      gap: var(--space-2);
      margin-bottom: var(--space-6);
      border-bottom: 1px solid var(--color-border);
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
    }
    .tab {
      padding: var(--space-3) var(--space-1);
      margin: 0 var(--space-2);
      box-shadow: inset 0 -2px 0 transparent;
      color: var(--color-text-secondary);
      font: 400 14px/1.4 var(--font-sans);
      text-decoration: none;
      white-space: nowrap;
    }
    .tab:hover {
      color: var(--color-brand-black);
      text-decoration: none;
    }
    .tab--on,
    .tab--on:hover {
      box-shadow: inset 0 -2px 0 var(--color-brand-primary);
      color: var(--color-brand-primary);
      font-weight: 600;
    }
  `,
})
export class AdminLayout {
  protected readonly context = inject(AdminContext);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly tabs = TABS;
  private readonly data = signal<Record<string, unknown>>({});
  protected readonly description = computed(() => String(this.data()['description'] ?? ''));
  protected readonly bare = computed(() => !!this.data()['bare']);
  /** The Models tab is not about one month. */
  protected readonly monthly = computed(() => this.data()['monthly'] !== false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.context.follow(this.route, destroyRef);
    this.readChild();
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe(() => this.readChild());
  }

  protected readonly monthOptions = computed<DropdownOption[]>(() =>
    this.context.months().map((month) => ({ value: month, label: monthLabel(month) })),
  );

  /**
   * The data of the open tab. Read from the snapshot tree: while the router is still
   * creating this layout (a click on a link), the child ActivatedRoute has no snapshot yet,
   * but the snapshot tree of the navigation is complete.
   */
  private readChild(): void {
    let child = this.route.snapshot?.firstChild ?? null;
    while (child?.firstChild) child = child.firstChild;
    this.data.set(child?.data ?? {});
  }
}
