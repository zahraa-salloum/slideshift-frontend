import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconName } from '../../../shared/ui/icon/icons';
import { Logo } from '../../../shared/ui/logo/logo';
import { UsageMeter } from '../../../shared/ui/usage-meter/usage-meter';

interface NavLink {
  path: string;
  label: string;
  icon: IconName;
  exact?: boolean;
}

/** Figma "Sidebar" with "Nav item" (Default, Hover, Active). */
@Component({
  selector: 'ss-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, Icon, Logo, UsageMeter],
  template: `
    <a routerLink="/" class="logo" (click)="navigate.emit()"><ss-logo /></a>
    <nav aria-label="Main">
      <ul role="list">
        @for (link of main; track link.path) {
          <li>
            <a
              class="nav-item"
              [routerLink]="link.path"
              routerLinkActive="nav-item--active"
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: !!link.exact }"
              (click)="navigate.emit()"
            >
              <ss-icon [name]="link.icon" [size]="20" />
              {{ link.label }}
            </a>
          </li>
        }
      </ul>
    </nav>

    <div class="bottom">
      @if (store.usage(); as usage) {
        <ss-usage-meter [usage]="usage" />
      }
      <nav aria-label="Account">
        <ul role="list">
          @for (link of secondary(); track link.path) {
            <li>
              <a
                class="nav-item"
                [routerLink]="link.path"
                routerLinkActive="nav-item--active"
                ariaCurrentWhenActive="page"
                (click)="navigate.emit()"
              >
                <ss-icon [name]="link.icon" [size]="20" />
                {{ link.label }}
              </a>
            </li>
          }
        </ul>
      </nav>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
      padding: var(--space-3) var(--space-4) var(--space-4);
      border-right: 1px solid var(--color-border);
      background: var(--color-surface);
      overflow-y: auto;
    }
    .logo {
      --logo-height: 44px;
      align-self: flex-start;
      margin-left: var(--space-2);
    }
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      height: 40px;
      padding: 0 var(--space-3);
      border-radius: var(--radius-md);
      color: var(--color-brand-black);
      font: 400 14px/1 var(--font-sans);
      text-decoration: none;
    }
    .nav-item:hover {
      background: var(--color-hover);
      text-decoration: none;
    }
    .nav-item--active,
    .nav-item--active:hover {
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
      font-weight: 600;
    }
    .bottom {
      display: grid;
      gap: var(--space-4);
      margin-top: auto;
    }
  `,
})
export class Sidebar {
  protected readonly store = inject(WorkspaceStore);
  readonly navigate = output<void>();

  protected readonly main: NavLink[] = [
    { path: '/', label: 'Home', icon: 'home', exact: true },
    { path: '/projects', label: 'My projects', icon: 'folder' },
    { path: '/courses', label: 'Courses', icon: 'course' },
    { path: '/templates/slides', label: 'Slide templates', icon: 'template' },
    { path: '/templates/lessons', label: 'Lesson templates', icon: 'customize' },
  ];

  private readonly auth = inject(AuthService);

  protected readonly secondary = computed<NavLink[]>(() => [
    { path: '/usage', label: 'Usage and plan', icon: 'bar-chart' },
    { path: '/help', label: 'Help and guide', icon: 'help' },
    // Only a link. The API checks the admin role on every admin request.
    ...(this.auth.user()?.role === 'admin'
      ? [{ path: '/admin', label: 'Admin', icon: 'admin' as const }]
      : []),
  ]);
}
