import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { errorFor } from '../../forms/validators';
import { Button } from '../button/button';
import { TextField } from '../text-field/text-field';

export interface PromptDialogData {
  title: string;
  label: string;
  value: string;
  maxLength: number;
  confirmLabel: string;
}

/** One text field in a dialog, for example renaming a project. Closes with the new text. */
@Component({
  selector: 'ss-prompt-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Button, TextField],
  template: `
    <h2 class="text-h1">{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="fields">
        <ss-text-field
          [label]="data.label"
          formControlName="value"
          [maxlength]="data.maxLength"
          [required]="true"
          [error]="errorFor(form.controls.value, data.label)"
        />
      </div>
      <div class="actions">
        <button ssButton variant="ghost" type="button" (click)="ref.close()">Cancel</button>
        <button ssButton variant="primary" type="submit">{{ data.confirmLabel }}</button>
      </div>
    </form>
  `,
  styleUrl: './dialog.css',
})
export class PromptDialog {
  protected readonly data = inject<PromptDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<string>>(DialogRef);
  protected readonly errorFor = errorFor;
  protected readonly form = inject(NonNullableFormBuilder).group({
    value: [
      this.data.value,
      [Validators.required, Validators.maxLength(this.data.maxLength), Validators.pattern(/\S/)],
    ],
  });

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.valid) this.ref.close(this.form.controls.value.value.trim());
  }
}
