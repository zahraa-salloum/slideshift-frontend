import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Course } from '../../../core/models/course.model';
import { plural } from '../../utils/format';
import { Icon } from '../icon/icon';

/** Figma "Course card": code, name, the course colours and a project summary. */
@Component({
  selector: 'ss-course-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  template: `
    <article class="card">
      <div class="top">
        <span class="icon" aria-hidden="true"><ss-icon name="course" [size]="20" /></span>
        <!-- Lecturer content: shown in the course's own colours, whatever the app theme. -->
        <span
          class="swatches lecturer-content"
          role="img"
          [attr.aria-label]="'Colours: ' + course().colors.join(', ')"
        >
          @for (color of course().colors; track $index) {
            <span class="dot" [style.background]="color"></span>
          }
        </span>
      </div>
      <h3 class="code">
        <a class="stretched" [routerLink]="['/courses', course().id]">{{ course().code }}</a>
      </h3>
      <p class="name">{{ course().name }}</p>
      <p class="summary">{{ summary() }}</p>
    </article>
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

  protected readonly summary = computed(() => {
    const c = this.course();
    const parts = [plural(c.project_count, 'project')];
    if (this.detailed() && c.needs_review_count) parts.push(`${c.needs_review_count} needs review`);
    if (this.detailed() && c.failed_count) parts.push(`${c.failed_count} failed`);
    return parts.join(' · ');
  });
}
