import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';

import { WorkspaceStore } from '../../../core/data/workspace.store';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { CourseCard } from '../../../shared/ui/course-card/course-card';
import { Icon } from '../../../shared/ui/icon/icon';
import { NewCard } from '../../../shared/ui/new-card/new-card';
import { Course } from '../../../core/models/course.model';
import { CourseDialogData, NewCourseDialog } from '../new-course-dialog/new-course-dialog';

/** Figma "Courses". */
@Component({
  selector: 'ss-course-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, Button, CourseCard, Icon, NewCard],
  template: `
    <header class="page-header">
      <div>
        <h1 class="text-h1">Courses</h1>
        <p>Each course keeps its own colours and default settings for new projects.</p>
      </div>
      <button ssButton variant="primary" type="button" (click)="newCourse()">
        <ss-icon name="plus" [size]="20" /> New course
      </button>
    </header>

    @if (store.courses(); as courses) {
      <ul class="card-grid" role="list">
        @for (course of courses; track course.id) {
          <li>
            <ss-course-card
              [course]="course"
              [detailed]="true"
              [editable]="true"
              (edit)="editCourse($event)"
            />
          </li>
        }
        <li>
          <button
            ssNewCard
            title="New course"
            text="Brand colours and defaults"
            (click)="newCourse()"
          ></button>
        </li>
      </ul>
    } @else {
      <div class="card-grid" aria-busy="true" aria-label="Loading courses">
        @for (i of [1, 2, 3]; track i) {
          <div class="skeleton"></div>
        }
      </div>
    }

    <ss-alert tone="info" [icon]="false" class="note">
      A project always belongs to one course. Its colours, look and AI options start from the course
      defaults, and you can change them per project.
    </ss-alert>
  `,
  styles: `
    .card-grid {
      margin: 0;
    }
    .note {
      margin-top: var(--space-8);
    }
    .skeleton {
      height: 150px;
      border-radius: var(--radius-lg);
      background: var(--color-skeleton);
    }
  `,
})
export class CourseList {
  protected readonly store = inject(WorkspaceStore);
  private readonly dialog = inject(Dialog);

  protected newCourse(): void {
    this.dialog.open(NewCourseDialog, { ariaLabel: 'New course' });
  }

  protected editCourse(course: Course): void {
    this.dialog.open<Course, CourseDialogData>(NewCourseDialog, {
      ariaLabel: `Edit ${course.code}`,
      data: { course },
    });
  }
}
