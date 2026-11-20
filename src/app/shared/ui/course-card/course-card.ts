import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { RouterLink } from '@angular/router';

import { Course } from '../../../core/models/course.model';
import { plural } from '../../utils/format';
import { Icon } from '../icon/icon';
import { IconButton } from '../icon-button/icon-button';

/** Figma "Course card": code, name, the course colours and a project summary. */
@Component({
  selector: 'ss-course-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, IconButton, CdkMenu, CdkMenuItem, CdkMenuTrigger],
  template: `
    <article class="card">
      <div class="top">
        <span class="icon" aria-hidden="true"><ss-icon name="course" [size]="20" /></span>
        <!-- Lecturer content: shown in the course's own colours, whatever the app theme. -->
        <span class="top__end">
          <span
            class="swatches lecturer-content"
            role="img"
            [attr.aria-label]="'Colours: ' + course().colors.join(', ')"
          >
            @for (color of course().colors; track $index) {
              <span class="dot" [style.background]="color"></span>
            }
          </span>
          @if (editable()) {
            <!-- As on project cards (row 256): course details are changed from here. -->
            <button
              ssIconButton
              class="more"
              icon="more"
              [label]="'Actions for ' + course().code"
              [cdkMenuTriggerFor]="actions"
            ></button>
          }
        </span>
      </div>
      <h3 class="code">
        <a class="stretched" [routerLink]="['/courses', course().id]">{{ course().code }}</a>
      </h3>
      <p class="name">{{ course().name }}</p>
      @if (course().term) {
        <p class="term">{{ course().term }}</p>
      }
      <p class="summary">{{ summary() }}</p>
    </article>

    <ng-template #actions>
      <div class="menu" cdkMenu>
        <button
          type="button"
          class="menu__item menu__item--compact"
          cdkMenuItem
          (cdkMenuItemTriggered)="edit.emit(course())"
        >
          <span class="menu__label">Edit details</span>
        </button>
        <a
          class="menu__item menu__item--compact"
          cdkMenuItem
          [routerLink]="['/courses', course().id, 'defaults']"
        >
          <span class="menu__label">Course defaults</span>
        </a>
      </div>
    </ng-template>
  `,
  styles: `
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      transition: border-color var(--motion-fast);
    }
    .card:hover {
      border-color: var(--color-brand-secondary);
    }
    .card:has(:focus-visible) {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-4);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    .top__end {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .more {
      position: relative;
      z-index: 1;
      margin-right: calc(-1 * var(--space-2));
    }
    .term {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
      margin: calc(-1 * var(--space-3)) 0 var(--space-4);
    }
    .swatches {
      display: flex;
      gap: var(--space-1);
    }
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px var(--color-border);
    }
    .code {
      font: 600 16px/1.4 var(--font-sans);
    }
    .stretched {
      color: inherit;
    }
    .stretched:focus-visible {
      outline: none;
    }
    .stretched::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .name {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
      margin-bottom: var(--space-4);
    }
    .summary {
      margin-top: auto;
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-brand-primary);
    }
  `,
})
export class CourseCard {
  readonly course = input.required<Course>();
  /** Home shows only the project count; Courses also shows what needs attention. */
  readonly detailed = input(false);
  /** Courses page: the ⋯ menu to edit the code, name, term and year (row 256). */
  readonly editable = input(false);
  readonly edit = output<Course>();

  protected readonly summary = computed(() => {
    const c = this.course();
    const parts = [plural(c.project_count, 'project')];
    if (this.detailed() && c.needs_review_count) parts.push(`${c.needs_review_count} needs review`);
    if (this.detailed() && c.failed_count) parts.push(`${c.failed_count} failed`);
    return parts.join(' · ');
  });
}
