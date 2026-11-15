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

export const TERMS = ['Fall', 'Spring', 'Summer'] as const;
export type TermName = (typeof TERMS)[number];

/** The term a date falls in: January to May is Spring, June to August Summer, then Fall. */
export function currentTerm(today: Date = new Date()): TermName {
  const month = today.getMonth();
  return month < 5 ? 'Spring' : month < 8 ? 'Summer' : 'Fall';
}

/** Years offered in the dialog: this year and the next five. */
export function upcomingYears(today: Date = new Date()): number[] {
  const year = today.getFullYear();
  return Array.from({ length: 6 }, (_, i) => year + i);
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

  protected readonly termOptions: DropdownOption[] = TERMS.map((t) => ({ value: t, label: t }));
  private readonly years = upcomingYears();
  protected readonly yearOptions: DropdownOption[] = this.years.map((y) => ({
    value: String(y),
    label: String(y),
  }));
  protected readonly form = inject(NonNullableFormBuilder).group({
    code: ['', [Validators.required, Validators.maxLength(32)]],
    term: [currentTerm() as string, Validators.required],
    year: [String(this.years[0]), Validators.required],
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
    const { code, term, year, name } = this.form.getRawValue();
    // The course keeps one term text, such as "Fall 2026".
    this.store.createCourse({ code, name, term: `${term} ${year}` }).subscribe({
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
