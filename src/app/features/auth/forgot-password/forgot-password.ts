import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { emailValidators, errorFor } from '../../../shared/forms/validators';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { TextField } from '../../../shared/ui/text-field/text-field';

/** The confirmation is the same whether or not the email has an account. */
@Component({
  selector: 'ss-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TextField, Button, Alert],
  template: `
    <h1 class="title text-h1">Reset your password</h1>
    <p class="subtitle">
      Type the email you sign in with. We will send you a link to set a new password.
    </p>

    <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <ss-text-field
        label="Email"
        type="email"
        formControlName="email"
        autocomplete="email"
        inputmode="email"
        placeholder="name@mail.aub.edu"
        [required]="true"
        [error]="errorFor(form.controls.email, 'Email')"
      />
      <button
        ssButton
        variant="primary"
        type="submit"
        [block]="true"
        [disabled]="pending()"
        [attr.aria-busy]="pending()"
      >
        {{ pending() ? 'Sending…' : 'Send reset link' }}
      </button>
      @if (sent(); as message) {
        <ss-alert tone="success">{{ message }}</ss-alert>
      }
      @if (error(); as message) {
        <ss-alert tone="error">{{ message }}</ss-alert>
      }
    </form>

    <p class="switch">Remembered it? <a routerLink="/login">Back to log in</a></p>
  `,
  styleUrl: '../auth-form.css',
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);

  protected readonly form = inject(NonNullableFormBuilder).group({ email: ['', emailValidators] });
  protected readonly pending = signal(false);
  protected readonly sent = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFor = errorFor;

  protected submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.pending.set(true);
    this.sent.set(null);
    this.error.set(null);
    this.auth.forgotPassword(this.form.controls.email.value).subscribe({
      next: (message) => {
        this.sent.set(message);
        this.pending.set(false);
      },
      error: (e: ApiError) => {
        this.error.set(e.message);
        this.pending.set(false);
      },
    });
  }
}
