import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { AccountApi } from '../../core/data/account.api';
import { ThemeService } from '../../core/theme/theme.service';
import { ThemePreference } from '../../core/models/user.model';
import { ChoiceCard } from '../../shared/ui/choice-card/choice-card';
import { Icon } from '../../shared/ui/icon/icon';
import { PasswordCard } from './password-card';
import { ProfileCard } from './profile-card';

const THEMES: { value: ThemePreference; title: string; text: string }[] = [
  { value: 'light', title: 'Light', text: 'White pages and panels.' },
  { value: 'dark', title: 'Dark', text: 'Easier on the eyes at night.' },
  { value: 'system', title: 'Match my system', text: 'Follows your computer setting.' },
];

/** Figma "Profile and settings": profile, password, appearance and sign in methods. */
@Component({
  selector: 'ss-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard, Icon, PasswordCard, ProfileCard],
  template: `
    <header class="page-header page-header--sticky">
      <div>
        <h1 class="text-h1">Profile and settings</h1>
        <p>Your account details and how SlideShift looks for you.</p>
      </div>
    </header>

    <div class="layout">
      <nav class="toc" aria-label="Settings sections">
        @for (link of sections; track link.id) {
          <a [href]="'#' + link.id" (click)="jump($event, link.id)">{{ link.label }}</a>
        }
      </nav>

      <div class="cards">
        <section id="profile" class="ss-card" aria-label="Profile">
          <ss-profile-card />
        </section>

        <section id="password" class="ss-card" aria-label="Password">
          <ss-password-card />
        </section>

        <section id="appearance" class="ss-card" aria-labelledby="appearance-title">
          <h2 id="appearance-title" class="text-h1">Appearance</h2>
          <p class="intro">
            Changes how SlideShift looks for you. Lectures and slides you make keep their own
            colours.
          </p>
          <div class="choices" role="radiogroup" aria-labelledby="appearance-title">
            @for (option of themes; track option.value) {
              <ss-choice-card
                name="theme"
                [value]="option.value"
                [title]="option.title"
                [description]="option.text"
                [checked]="theme.preference() === option.value"
                (picked)="setTheme(option.value)"
              />
            }
          </div>
        </section>

        <section id="sign-in" class="ss-card" aria-labelledby="sign-in-title">
          <h2 id="sign-in-title" class="text-h1">Sign in methods</h2>
          <ul class="methods" role="list">
            <li class="method">
              <div>
                <p class="strong">Email and password</p>
                <p class="muted">{{ auth.user()?.email }}</p>
              </div>
              <span class="tag tag--ok"><ss-icon name="check-circle" [size]="16" /> In use</span>
            </li>
            <li class="method">
              <div>
                <p class="strong">Google</p>
                <p class="muted">Sign in with your university Google account.</p>
              </div>
              <span class="tag">Coming later</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  `,
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(AccountApi);

  protected readonly themes = THEMES;
  protected readonly sections = [
    { id: 'profile', label: 'Profile' },
    { id: 'password', label: 'Password' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'sign-in', label: 'Sign in methods' },
  ];

  protected setTheme(value: ThemePreference): void {
    this.theme.set(value);
    // Saved to the profile too, so the choice follows the lecturer to other devices.
    this.api.updateTheme(value).subscribe({ next: (user) => this.auth.setUser(user) });
  }

  /** In page links without changing the route (the app uses path based routing). */
  protected jump(event: Event, id: string): void {
    event.preventDefault();
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
}
