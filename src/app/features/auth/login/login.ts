import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { safeReturnUrl } from '../../../core/auth/return-url';
import { ApiError } from '../../../core/http/api-error';
import { emailValidators, errorFor } from '../../../shared/forms/validators';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { TextField } from '../../../shared/ui/text-field/text-field';

@Component({
  selector: 'ss-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TextField, Button, Alert],
  templateUrl: './login.html',
  styleUrl: '../auth-form.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', emailValidators],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFor = errorFor;
  /** A fixed message chosen by name, so a link can not put its own text on this page. */
  protected readonly notice =
    this.route.snapshot.queryParamMap.get('notice') === 'password_changed'
      ? 'Your password was changed and you were logged out everywhere. Log in with the new one.'
      : null;

  protected submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.pending.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        const target = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        void this.router.navigateByUrl(target);
      },
      error: (e: ApiError) => {
        this.pending.set(false);
        if (e.fieldErrors['email']) {
          this.form.controls.email.setErrors({ server: 'Enter a valid email address.' });
        } else {
          this.error.set(e.message);
        }
      },
    });
  }
}
