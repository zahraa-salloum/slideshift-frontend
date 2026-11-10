import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
import { AccountApi } from '../../core/data/account.api';
import { ApiError } from '../../core/http/api-error';
import { errorFor, matchFields, passwordPolicy } from '../../shared/forms/validators';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { TextField } from '../../shared/ui/text-field/text-field';

/**
 * Figma "Profile and settings", Password card. A change ends every session, this one too,
 * so the lecturer goes to log in with the new password right after.
 */
@Component({
  selector: 'ss-password-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, Button, TextField],
  template: `
    <h2 class="text-h1">Password</h2>
    <p class="intro">
      Use at least 8 characters, with a letter and a number. Changing it logs you out on every
      device.
    </p>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <ss-text-field
        label="Current password"
        type="password"
        formControlName="current_password"
        autocomplete="current-password"
        [maxlength]="128"
        [required]="true"
        [error]="errorFor(form.controls.current_password, 'Current password')"
      />
      <div class="grid">
        <ss-text-field
          label="New password"
          type="password"
          formControlName="new_password"
          autocomplete="new-password"
          placeholder="At least 8 characters"
          [maxlength]="128"
          [required]="true"
          [error]="errorFor(form.controls.new_password, 'New password')"
        />
        <ss-text-field
          label="Repeat new password"
          type="password"
          formControlName="repeat"
          autocomplete="new-password"
          placeholder="Type it again"
          [maxlength]="128"
          [required]="true"
          [error]="errorFor(form.controls.repeat, 'New password')"
        />
      </div>
      @if (error(); as message) {
        <ss-alert tone="error">{{ message }}</ss-alert>
      }
      <div class="actions">
        <button ssButton type="submit" [disabled]="pending()">Change password</button>
      </div>
    </form>
  `,
  styleUrl: './profile-card.css',
})
export class PasswordCard {
  private readonly api = inject(AccountApi);
  private readonly auth = inject(AuthService);

  protected readonly errorFor = errorFor;
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      current_password: ['', [Validators.required, Validators.maxLength(128)]],
      new_password: ['', [Validators.required, passwordPolicy]],
      repeat: ['', [Validators.required]],
    },
    { validators: matchFields('repeat', 'new_password') },
  );

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.pending()) return;
    const { current_password, new_password } = this.form.getRawValue();
    this.pending.set(true);
    this.error.set(null);
    this.api.changePassword({ current_password, new_password }).subscribe({
      next: () => this.auth.expireSession('/profile', 'password_changed'),
      error: (e: ApiError) => {
        this.pending.set(false);
        if (e.code === 'wrong_password') {
          this.form.controls.current_password.setErrors({ server: e.message });
        } else if (e.fieldErrors['new_password']) {
          this.form.controls.new_password.setErrors({ passwordPolicy: true });
        } else {
          this.error.set(e.message);
        }
      },
    });
  }
}
