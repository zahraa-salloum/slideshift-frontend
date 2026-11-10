import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { WorkspaceStore } from '../../../core/data/workspace.store';
import { ApiError } from '../../../core/http/api-error';
import { errorFor } from '../../../shared/forms/validators';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { Dropdown, DropdownOption } from '../../../shared/ui/dropdown/dropdown';
import { TextField } from '../../../shared/ui/text-field/text-field';

/** Terms offered in the dialog: this term and the next two. */
export function upcomingTerms(today: Date = new Date()): string[] {
  const names = ['Spring', 'Summer', 'Fall'] as const;
  const month = today.getMonth();
  let index = month < 5 ? 0 : month < 8 ? 1 : 2;
  let year = today.getFullYear();
  const terms: string[] = [];
  for (let i = 0; i < 3; i++) {
    terms.push(`${names[index]} ${year}`);
    index = (index + 1) % 3;
    if (index === 0) year++;
  }
  return terms;
}

/** Figma "New course dialog". */
@Component({
  selector: 'ss-new-course-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, Button, Dropdown, TextField],
  templateUrl: './new-course-dialog.html',
  styleUrls: ['../../../shared/ui/dialog/dialog.css', './new-course-dialog.css'],
})
export class NewCourseDialog {
  private readonly ref = inject(DialogRef);
  private readonly store = inject(WorkspaceStore);
  private readonly router = inject(Router);

  protected readonly terms = upcomingTerms();
  protected readonly termOptions: DropdownOption[] = this.terms.map((t) => ({
    value: t,
    label: t,
  }));
  protected readonly form = inject(NonNullableFormBuilder).group({
    code: ['', [Validators.required, Validators.maxLength(32)]],
    term: [this.terms[0], Validators.required],
    name: ['', [Validators.required, Validators.maxLength(120)]],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFor = errorFor;

  protected close(): void {
    this.ref.close();
  }

  protected create(thenDefaults: boolean): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.pending.set(true);
    this.error.set(null);
    this.store.createCourse(this.form.getRawValue()).subscribe({
      next: (course) => {
        this.ref.close(course);
        if (thenDefaults) void this.router.navigate(['/courses', course.id, 'defaults']);
      },
      error: (e: ApiError) => {
        this.pending.set(false);
        if (e.code === 'course_exists') this.form.controls.code.setErrors({ server: e.message });
        else this.error.set(e.message);
      },
    });
  }
}
