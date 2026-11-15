import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** Same rule as the API: at least 8 characters, with a letter and a number. */
export const passwordPolicy: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '');
  if (!value) return null;
  const ok = value.length >= 8 && value.length <= 128 && /\d/.test(value) && /\p{L}/u.test(value);
  return ok ? null : { passwordPolicy: true };
};

/** Group validator: `field` must equal `other`. The error is set on `field`. */
export function matchFields(field: string, other: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const a = group.get(field);
    const b = group.get(other);
    if (!a || !b) return null;
    const mismatch = !!a.value && a.value !== b.value;
    const errors = { ...(a.errors ?? {}) };
    if (mismatch) errors['mismatch'] = true;
    else delete errors['mismatch'];
    a.setErrors(Object.keys(errors).length ? errors : null);
    return null;
  };
}

export const emailValidators = [Validators.required, Validators.email, Validators.maxLength(254)];

const MESSAGES: Record<string, (label: string) => string> = {
  required: (label) => `Enter your ${label.toLowerCase()}.`,
  email: () => 'Enter an email like name@mail.aub.edu.',
  maxlength: (label) => `${label} is too long.`,
  passwordPolicy: () => 'Use at least 8 characters, with a letter and a number.',
  mismatch: () => 'The two passwords do not match.',
  requiredTrue: () => 'Please agree to continue.',
};

/**
 * The message for a control's first error, shown only after the lecturer pressed the form's
 * button (it calls markAllAsTouched). Leaving a field or typing in it shows nothing, so a form
 * is not red before anyone tried to send it. After that, errors clear as they are fixed.
 */
export function errorFor(control: AbstractControl | null, label: string): string | null {
  if (!control || !control.errors || !control.touched) return null;
  const key = Object.keys(control.errors)[0];
  if (key === 'server') return String(control.errors['server']);
  return MESSAGES[key]?.(label) ?? `Check your ${label.toLowerCase()}.`;
}
