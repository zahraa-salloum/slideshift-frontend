import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';

import { AuthService } from '../../../core/auth/auth.service';
import { AccountApi } from '../../../core/data/account.api';
import { ProfilePhoto } from '../../../core/data/profile-photo.store';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { ThemeService } from '../../../core/theme/theme.service';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';

/** Figma "Top bar": search, course switcher, theme toggle and account menu. */
@Component({
  selector: 'ss-top-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Avatar,
    Icon,
    IconButton,
  ],
  templateUrl: './top-bar.html',
  styleUrl: './top-bar.css',
})
export class TopBar {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(WorkspaceStore);
  protected readonly theme = inject(ThemeService);
  protected readonly photo = inject(ProfilePhoto);
  private readonly accountApi = inject(AccountApi);
  private readonly router = inject(Router);

  readonly navOpen = input(false);
  readonly toggleNav = output<void>();

  protected readonly query = signal('');
  /** The page the lecturer searched from, where clearing the search takes them back. */
  private before = '/';

  constructor() {
    // The box shows what the results page is for (also after a reload or a shared link), and is
    // emptied when the lecturer leaves the results.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((e) => {
        const url = this.router.parseUrl(e.urlAfterRedirects);
        const onSearch = e.urlAfterRedirects.startsWith('/search');
        this.query.set(onSearch ? (url.queryParamMap.get('q') ?? '') : '');
      });
  }

  protected search(): void {
    const q = this.query().trim();
    if (!q) return;
    if (!this.router.url.startsWith('/search')) this.before = this.router.url;
    void this.router.navigate(['/search'], { queryParams: { q } });
  }

  /** The clear button and Escape: empty the box, and leave the results for the page before. */
  protected clear(): void {
    this.query.set('');
    if (this.router.url.startsWith('/search')) void this.router.navigateByUrl(this.before);
  }

  protected toggleTheme(): void {
    const next = this.theme.toggle();
    // Saved to the profile too, so the choice follows the lecturer to other devices.
    this.accountApi.updateTheme(next).subscribe({ next: (user) => this.auth.setUser(user) });
  }
}
