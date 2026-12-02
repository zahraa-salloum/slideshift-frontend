import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

import { Icon } from '../../shared/ui/icon/icon';
import { Logo } from '../../shared/ui/logo/logo';

/** Split screen for Log in, Sign up, Forgot password and Set a new password. */
@Component({
  selector: 'ss-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Logo, Icon],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {
  protected readonly benefits = [
    'Clean slides as PDF or PowerPoint',
    'Interactive lectures that work on phones',
    'PDF to Slides for dense notes and worksheets',
    'Narrated videos from your lecture material',
    'You approve every change before it is shared',
  ];
}
