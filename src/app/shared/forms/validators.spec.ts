import { FormControl, FormGroup, Validators } from '@angular/forms';

import { errorFor, matchFields, passwordPolicy } from './validators';

describe('form validators', () => {
  it('matches the API password policy', () => {
    const check = (v: string) => passwordPolicy(new FormControl(v));
    expect(check('lecture2026')).toBeNull();
    expect(check('short1')).toEqual({ passwordPolicy: true });
    expect(check('onlyletters')).toEqual({ passwordPolicy: true });
    expect(check('12345678')).toEqual({ passwordPolicy: true });
  });

  it('flags passwords that do not match', () => {
    const group = new FormGroup(
      { password: new FormControl('lecture2026'), repeat: new FormControl('other') },
      { validators: matchFields('repeat', 'password') },
    );
    expect(group.get('repeat')?.hasError('mismatch')).toBe(true);
    group.get('repeat')?.setValue('lecture2026');
    expect(group.get('repeat')?.errors).toBeNull();
  });

  it('only shows errors after the form was sent', () => {
    const control = new FormControl('', [Validators.required, Validators.email]);
    expect(errorFor(control, 'Email')).toBeNull();
    control.setValue('name@');
    control.markAsDirty();
    expect(errorFor(control, 'Email')).toBeNull(); // typing alone shows nothing
    control.markAsTouched(); // the form's button marks every field
    expect(errorFor(control, 'Email')).toBe('Enter an email like name@mail.aub.edu.');
    control.setValue('name@mail.aub.edu');
    expect(errorFor(control, 'Email')).toBeNull(); // and it clears once fixed
  });
});
