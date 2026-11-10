import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

import { Button } from '../button/button';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
}

/** Asks before a consequential action. Closes with `true` only when confirmed. */
@Component({
  selector: 'ss-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button],
  template: `
    <h2 class="text-h1" id="confirm-title">{{ data.title }}</h2>
    <p class="text">{{ data.message }}</p>
    <div class="actions">
      <button ssButton variant="ghost" type="button" (click)="ref.close(false)">Cancel</button>
      <button
        ssButton
        type="button"
        [variant]="data.danger ? 'danger' : 'primary'"
        (click)="ref.close(true)"
      >
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
  styleUrl: './dialog.css',
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
}
