import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { WorkspaceStore } from '../../core/data/workspace.store';
import { Sidebar } from './sidebar/sidebar';
import { TopBar } from './top-bar/top-bar';

/** Figma "App shell": sidebar 264, top bar 64, content padding 32. */
@Component({
  selector: 'ss-app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Sidebar, TopBar],
  template: `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <div class="shell" [class.shell--nav-open]="navOpen()">
      <ss-sidebar class="shell__sidebar" id="app-nav" (navigate)="navOpen.set(false)" />
      @if (navOpen()) {
        <div class="shell__scrim" aria-hidden="true" (click)="navOpen.set(false)"></div>
      }
      <div class="shell__body">
        <ss-top-bar [navOpen]="navOpen()" (toggleNav)="navOpen.set(!navOpen())" />
        <main id="main-content" class="shell__main" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .shell {
      display: grid;
      grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
      min-height: 100dvh;
      background: var(--color-surface);
    }
    .shell__sidebar {
      position: sticky;
      top: 0;
      height: 100dvh;
    }
    .shell__body {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    /* The top bar stays at the top while the page scrolls. It is sticky here, on its own
       element, since a sticky element only sticks inside its parent. */
    .shell__body > ss-top-bar {
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .shell__main {
      flex: 1;
      padding: var(--content-padding);
      outline: none;
    }
    .shell__scrim {
      display: none;
    }
    @media (max-width: 1024px) {
      .shell {
        grid-template-columns: minmax(0, 1fr);
      }
      .shell__sidebar {
        position: fixed;
        inset: 0 auto 0 0;
        z-index: 30;
        width: var(--sidebar-width);
        transform: translateX(-100%);
        transition: transform var(--motion-medium);
        box-shadow: var(--shadow-popover);
      }
      .shell--nav-open .shell__sidebar {
        transform: none;
      }
      .shell__scrim {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 20;
        background: var(--color-overlay);
      }
      .shell__main {
        padding: var(--space-6) var(--space-4);
      }
    }
  `,
})
export class AppShell implements OnInit {
  private readonly store = inject(WorkspaceStore);
  protected readonly navOpen = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.navOpen.set(false));
  }

  ngOnInit(): void {
    this.store.loadCourses();
    this.store.loadUsage();
  }
}
