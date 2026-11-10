import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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

  protected query = '';

  protected search(): void {
    const q = this.query.trim();
    if (q) void this.router.navigate(['/search'], { queryParams: { q } });
  }

  protected toggleTheme(): void {
    const next = this.theme.toggle();
    // Saved to the profile too, so the choice follows the lecturer to other devices.
    this.accountApi.updateTheme(next).subscribe({ next: (user) => this.auth.setUser(user) });
  }
}
