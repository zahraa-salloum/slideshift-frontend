import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { errorFor, matchFields, passwordPolicy } from '../../../shared/forms/validators';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { TextField } from '../../../shared/ui/text-field/text-field';

/**
 * Reached from the email link `/reset-password#token=...`. The token is in the URL
 * fragment, which browsers never send to a server, and it is removed from the address bar
 * as soon as it is read so it does not stay in history.
 */
@Component({
  selector: 'ss-reset-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TextField, Button, Alert],
  template: `
    <h1 class="title text-h1">Set a new password</h1>
    <p class="subtitle">Choose a password you have not used for SlideShift before.</p>

    @if (missingToken()) {
      <ss-alert tone="error">
        This reset link is incomplete. Open the link from the email again, or ask for a new one.
      </ss-alert>
      <p class="switch"><a routerLink="/forgot-password">Ask for a new link</a></p>
    } @else {
      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error(); as message) {
          <ss-alert tone="error">{{ message }}</ss-alert>
        }
        <ss-text-field
          label="New password"
          type="password"
          formControlName="password"
          autocomplete="new-password"
          placeholder="At least 8 characters"
          hint="At least 8 characters, with a number."
          [maxlength]="128"
          [required]="true"
          [error]="errorFor(form.controls.password, 'New password')"
        />
        <ss-text-field
          label="Repeat new password"
          type="password"
          formControlName="repeat"
          autocomplete="new-password"
          placeholder="Type it again"
          [required]="true"
          [error]="errorFor(form.controls.repeat, 'Password again')"
        />
        <button
          ssButton
          variant="primary"
          type="submit"
          [block]="true"
          [disabled]="pending()"
          [attr.aria-busy]="pending()"
        >
          {{ pending() ? 'Saving…' : 'Save and log in' }}
        </button>
      </form>
      <p class="switch">Changed your mind? <a routerLink="/login">Back to log in</a></p>
    }
  `,
  styleUrl: '../auth-form.css',
})
export class ResetPassword implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private token = '';

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      password: ['', [Validators.required, passwordPolicy]],
      repeat: ['', Validators.required],
    },
    { validators: matchFields('repeat', 'password') },
  );
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly missingToken = signal(false);
  protected readonly errorFor = errorFor;

  ngOnInit(): void {
    const hash = this.document.location?.hash ?? '';
    this.token = new URLSearchParams(hash.replace(/^#/, '')).get('token') ?? '';
    this.missingToken.set(this.token.length < 20);
    if (hash) {
      this.document.defaultView?.history.replaceState(null, '', this.document.location.pathname);
    }
  }

  protected submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.pending.set(true);
    this.error.set(null);
    this.auth.resetPassword(this.token, this.form.controls.password.value).subscribe({
      next: () => void this.router.navigateByUrl('/'),
      error: (e: ApiError) => {
        this.error.set(e.message);
        this.pending.set(false);
      },
    });
  }
}
