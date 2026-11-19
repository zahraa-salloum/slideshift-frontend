import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { CreativeSettings, PictureSettings } from '../../../core/models/course.model';
import { ProjectMode } from '../../../core/models/project.model';
import { ChangeLevel, FigureMode, SlideLayout } from '../../../core/models/wizard.model';
import {
  FigureOptions,
  FigureSettings,
  LayoutOptions,
  LessonComponentSettings,
  LessonOptions,
} from '../../../shared/ui/ai-options/ai-options';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { CreativeOptions } from '../../../shared/ui/creative-options/creative-options';
import { PictureOptions } from '../../../shared/ui/picture-options/picture-options';
import { WizardStore } from '../wizard.store';

let nextId = 0;

interface Level {
  value: ChangeLevel;
  label: string;
  text: string;
}

export const CHANGE_LEVELS: Level[] = [
  {
    value: 'faithful',
    label: 'Faithful',
    text: 'Closest to your slides. The same content in a clean, consistent look.',
  },
  {
    value: 'light',
    label: 'Light (recommended)',
    text: 'Adds step by step layouts for sequences and two columns for comparisons.',
  },
  {
    value: 'rich',
    label: 'Rich',
    text: 'Adds quizzes and more structure. Quiz questions are new text you approve.',
  },
];

/**
 * The choices of "What may the AI do?" for one mode, read from and written to the WizardStore
 * in hand. The wizard's AI step shows them for the project's mode; a course's defaults page shows
 * them for all three modes with a store of its own, so a course sets exactly what each wizard asks
 * and in the same words (row 217). `course` leaves out what depends on an uploaded deck.
 */
@Component({
  selector: 'ss-ai-choices',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ChoiceCard,
    PictureOptions,
    CreativeOptions,
    LayoutOptions,
    LessonOptions,
    FigureOptions,
  ],
  styleUrls: ['./step.css'],
  template: `
    @if (mode() === 'creative') {
      <ss-creative-options
        [value]="store.creativeAi()"
        [slideCount]="store.selectedCount()"
        [note]="creativeNote()"
        [wide]="course()"
        (changed)="setCreative($event)"
      />
      <ss-layout-options
        [value]="store.creativeAi().layouts"
        (changed)="setCreativeLayouts($event)"
      />
    } @else if (mode() === 'slides') {
      <fieldset class="group">
        <legend>How much may change</legend>
        <p class="hint">The words and numbers always come from your slides.</p>
        <div class="stack">
          @for (level of levels; track level.value) {
            <ss-choice-card
              [name]="name + '-level'"
              [value]="level.value"
              [title]="level.label"
              [description]="level.text"
              [checked]="store.slidesAi().change_level === level.value"
              (picked)="setLevel($event)"
            />
          }
        </div>
      </fieldset>

      <ss-layout-options [value]="store.slidesAi().layouts" (changed)="setLayouts($event)" />

      <ss-figure-options
        [value]="store.slidesAi()"
        (changed)="setSlidesFigures($event.figure_mode!)"
      />

      <ss-picture-options
        [value]="store.slidesAi().pictures"
        [note]="pictureNote()"
        (changed)="setSlidesPictures($event)"
      />
    } @else {
      <fieldset class="group">
        <legend>Slide structure</legend>
        <p class="hint">How closely the lecture follows your deck.</p>
        <div class="stack">
          <ss-choice-card
            [name]="name + '-structure'"
            value="free"
            title="Let the AI regroup the slides (recommended)"
            description="Slides can be merged or split into screens, so the lecture flows. Every slide still appears."
            [checked]="store.lessonAi().structure === 'free'"
            (picked)="setStructure($event)"
          />
          <ss-choice-card
            [name]="name + '-structure'"
            value="keep"
            title="Keep the original slides"
            description="One screen for each slide, in the same order, with only its own content."
            [checked]="store.lessonAi().structure === 'keep'"
            (picked)="setStructure($event)"
          />
        </div>
      </fieldset>

      <ss-lesson-options [value]="store.lessonAi()" (changed)="setLessonOptions($event)" />

      <ss-figure-options
        [lesson]="true"
        [value]="store.lessonAi()"
        (changed)="setLessonFigureOptions($event)"
      />

      <ss-picture-options
        [value]="store.lessonAi().pictures"
        [note]="pictureNote()"
        (changed)="setLessonPictures($event)"
      />
    }
  `,
})
export class AiChoices {
  readonly mode = input.required<ProjectMode>();
  /** Shown for a course's defaults: no deck, so no counts of its slides or pictures. */
  readonly course = input(false);

  protected readonly store = inject(WizardStore);
  protected readonly levels = CHANGE_LEVELS;
  /** Radio groups of the same mode shown twice on one page must not share a name. */
  protected readonly name = `ai-${nextId++}`;

  protected readonly pictureNote = computed(() => {
    if (this.course()) return 'One image model call per picture · charts and diagrams are skipped';
    const n = this.store.figureCount();
    if (!n) return 'These slides have no pictures, so nothing is sent to the image model.';
    return `Up to ${n} ${n === 1 ? 'picture' : 'pictures'} in these slides · one image model call each · charts and diagrams are skipped`;
  });

  /** Creative slides: what the AI pictures cost at most. */
  protected readonly creativeNote = computed(() => {
    if (this.course()) return 'One image model call per picture, only for the slides that need one';
    const n = this.store.creativeAi().pictures;
    return `Up to ${n} ${n === 1 ? 'picture' : 'pictures'} · one image model call each · the cost is on the Review step`;
  });

  protected setLevel(value: string): void {
    this.store.slidesAi.update((ai) => ({ ...ai, change_level: value as ChangeLevel }));
  }

  protected setLayouts(layouts: SlideLayout[]): void {
    this.store.slidesAi.update((ai) => ({ ...ai, layouts }));
  }

  protected setSlidesFigures(value: FigureMode): void {
    this.store.slidesAi.update((ai) => ({ ...ai, figure_mode: value }));
  }

  protected setSlidesPictures(pictures: PictureSettings): void {
    this.store.slidesAi.update((ai) => ({ ...ai, pictures }));
  }

  protected setStructure(value: string): void {
    this.store.lessonAi.update((ai) => ({ ...ai, structure: value as 'free' | 'keep' }));
  }

  protected setLessonOptions(change: Partial<LessonComponentSettings>): void {
    this.store.lessonAi.update((ai) => ({ ...ai, ...change }));
  }

  protected setLessonFigureOptions(change: Partial<FigureSettings>): void {
    this.store.lessonAi.update((ai) => ({ ...ai, ...change }));
  }

  protected setLessonPictures(pictures: PictureSettings): void {
    this.store.lessonAi.update((ai) => ({ ...ai, pictures }));
  }

  protected setCreative(settings: CreativeSettings): void {
    this.store.creativeAi.update((ai) => ({ ...ai, ...settings }));
  }

  protected setCreativeLayouts(layouts: SlideLayout[]): void {
    this.store.creativeAi.update((ai) => ({ ...ai, layouts }));
  }
}
