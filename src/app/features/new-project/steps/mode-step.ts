import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ProjectMode } from '../../../core/models/project.model';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconName } from '../../../shared/ui/icon/icons';
import { WizardStore } from '../wizard.store';

interface ModeOption {
  value: ProjectMode;
  icon: IconName;
  title: string;
  text: string;
  points: string[];
}

/** Step 1: Slides, Interactive lecture or Video. Creative slides are no longer offered. */
@Component({
  selector: 'ss-mode-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="intro">
      <h1 class="text-h1">What do you want to make?</h1>
      <p>You can make another kind from the same deck later.</p>
    </div>
    <fieldset class="modes">
      <legend class="sr-only">Mode</legend>
      @for (option of options; track option.value) {
        <label
          class="mode"
          [class.mode--on]="store.mode() === option.value"
          [class.mode--off]="!store.modeAllowed(option.value)"
        >
          <input
            type="radio"
            name="mode"
            class="mode__radio"
            [value]="option.value"
            [checked]="store.mode() === option.value"
            [disabled]="!store.modeAllowed(option.value)"
            (change)="pick(option.value)"
          />
          <span class="mode__icon" aria-hidden="true"
            ><ss-icon [name]="option.icon" [size]="24"
          /></span>
          <span class="mode__title text-h2">{{ option.title }}</span>
          <span class="mode__text">{{ option.text }}</span>
          <ul role="list" class="mode__points">
            @for (point of option.points; track point) {
              <li><ss-icon name="check-circle" [size]="16" /> {{ point }}</li>
            }
          </ul>
        </label>
      }
    </fieldset>
    @if (store.fromTemplate(); as from) {
      <p class="from">
        Started from the {{ from.kind === 'slides' ? 'slide' : 'lesson' }} template you chose:
        {{
          from.kind === 'slides'
            ? 'it makes slides.'
            : 'it makes an interactive lecture.'
        }}
      </p>
    }
  `,
  styleUrls: ['./step.css'],
  styles: `
    .modes {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: var(--space-6);
      margin: 0;
      padding: 0;
      border: 0;
    }
    .mode {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      padding: var(--space-6);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      cursor: pointer;
    }
    .mode:hover {
      border-color: var(--color-brand-secondary);
    }
    /* Not possible with the template the project started from (row 231). */
    .mode--off,
    .mode--off:hover {
      border-color: var(--color-border);
      opacity: 0.5;
      cursor: not-allowed;
    }
    .from {
      margin-top: var(--space-4);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .mode--on,
    .mode--on:hover {
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-6) - 1px);
    }
    .mode:has(:focus-visible) {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .mode__radio {
      position: absolute;
      top: var(--space-6);
      right: var(--space-6);
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--color-brand-primary);
    }
    .mode__radio:focus-visible {
      outline: none;
    }
    .mode__icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      margin-bottom: var(--space-4);
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    .mode__text {
      color: var(--color-text-secondary);
      padding-bottom: var(--space-4);
      border-bottom: 1px solid var(--color-border);
      margin-bottom: var(--space-2);
    }
    .mode__points {
      display: grid;
      gap: var(--space-2);
      margin: 0;
    }
    .mode__points li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .mode__points ss-icon {
      color: var(--color-brand-primary);
    }
  `,
})
export class ModeStep {
  protected readonly store = inject(WizardStore);

  protected readonly options: ModeOption[] = [
    {
      value: 'slides',
      icon: 'monitor',
      title: 'Slides',
      text: 'One clean slide for every slide in your deck.',
      points: [
        'Download as PDF or PowerPoint',
        'Fixed 16:9 slides for presenting and printing',
        'Built in slide looks and your colours',
      ],
    },
    {
      value: 'pdf_slides',
      icon: 'file',
      title: 'PDF to slides',
      text: 'Slides from a book, notes or any dense PDF: a full page becomes as many slides as it needs.',
      points: [
        'The AI decides what goes together, code checks every line is kept',
        'A slide that does not fit is cut in two',
        'PDF only. Download as PDF or PowerPoint',
      ],
    },
    {
      value: 'lesson',
      icon: 'sparkle',
      title: 'Interactive lecture',
      text: 'One web page that students can click through.',
      points: [
        'Steps, cards, charts, tabs and quizzes',
        'Works on phones, tablets and laptops',
        'Download as one HTML file',
      ],
    },
    {
      value: 'video',
      icon: 'video',
      title: 'Video',
      text: 'A narrated, animated video for each chapter of your book or deck.',
      points: [
        'Things build and move as the voice speaks',
        'Questions pause the video until answered',
        'Every word checked against your book',
      ],
    },
  ];

  protected pick(mode: ProjectMode): void {
    this.store.mode.set(mode);
    this.store.save();
  }
}
