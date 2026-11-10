import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { emailValidators, errorFor, passwordPolicy } from '../../../shared/forms/validators';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { Checkbox } from '../../../shared/ui/checkbox/checkbox';
import { TextField } from '../../../shared/ui/text-field/text-field';

@Component({
  selector: 'ss-signup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TextField, Button, Alert, Checkbox],
  templateUrl: './signup.html',
  styleUrl: '../auth-form.css',
})
export class Signup {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group({
    full_name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', emailValidators],
    password: ['', [Validators.required, passwordPolicy]],
    accept_terms: [false, Validators.requiredTrue],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFor = errorFor;

  protected submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.pending.set(true);
    this.error.set(null);
    const { full_name, email, password } = this.form.getRawValue();
    this.auth.signup({ full_name, email, password, accept_terms: true }).subscribe({
      next: () => void this.router.navigateByUrl('/'),
      error: (e: ApiError) => {
        this.pending.set(false);
        const field = Object.keys(e.fieldErrors)[0];
        if (e.code === 'email_taken') {
          this.form.controls.email.setErrors({ server: e.message });
        } else if (field && field in this.form.controls) {
          this.form.get(field)?.setErrors({ server: e.fieldErrors[field] });
        } else {
          this.error.set(e.message);
        }
      },
    });
  }
}
