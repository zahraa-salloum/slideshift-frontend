import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';

import { CreativeSettings, PictureSettings } from '../../../core/models/course.model';

import {
  ChangeLevel,
  DiagramKind,
  FigureMode,
  LessonComponent,
  SlideLayout,
} from '../../../core/models/wizard.model';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { Button } from '../../../shared/ui/button/button';
import { CreativeOptions } from '../../../shared/ui/creative-options/creative-options';
import { PictureOptions } from '../../../shared/ui/picture-options/picture-options';
import {
  RECOMMENDED_CREATIVE_AI,
  RECOMMENDED_LESSON_AI,
  RECOMMENDED_SLIDES_AI,
  WizardStore,
} from '../wizard.store';

interface Option<T extends string> {
  value: T;
  label: string;
}

function toggled<T>(items: readonly T[], item: T, on: boolean): T[] {
  const without = items.filter((x) => x !== item);
  return on ? [...without, item] : without;
}

/** Step 5: how far the AI may go. Every change is still approved in the editor. */
@Component({
  selector: 'ss-ai-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard, Button, PictureOptions, CreativeOptions],
  templateUrl: './ai-step.html',
  styleUrls: ['./step.css'],
  styles: `
    .check {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      font: 600 14px/1.4 var(--font-sans);
      cursor: pointer;
    }
    .check input {
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--color-brand-primary);
    }
    .check--described {
      align-items: flex-start;
    }
    .check small {
      display: block;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .nested {
      display: grid;
      gap: var(--space-4);
      margin: var(--space-4) 0 0 var(--space-8);
    }
    .nested h3 {
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .footnote {
      margin-top: var(--space-3);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
  `,
})
export class AiStep {
  protected readonly store = inject(WizardStore);

  protected readonly levels: (Option<ChangeLevel> & { text: string })[] = [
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
  protected readonly layouts: Option<SlideLayout>[] = [
    { value: 'title', label: 'Title' },
    { value: 'bullets', label: 'Bullets' },
    { value: 'steps', label: 'Steps' },
    { value: 'two_column', label: 'Two column' },
    { value: 'table', label: 'Table' },
    { value: 'callout', label: 'Callout' },
    { value: 'quiz', label: 'Quiz' },
  ];
  protected readonly components: Option<LessonComponent>[] = [
    { value: 'text', label: 'Text' },
    { value: 'key_points', label: 'Key points' },
    { value: 'reveal', label: 'Reveal' },
    { value: 'cards', label: 'Cards' },
    { value: 'flip_cards', label: 'Flip cards' },
    { value: 'tabs', label: 'Tabs' },
    { value: 'steps', label: 'Steps' },
    { value: 'compare', label: 'Compare' },
    { value: 'table', label: 'Table' },
    { value: 'quote', label: 'Quote' },
    { value: 'callout', label: 'Callout' },
    { value: 'figure', label: 'Figure' },
    { value: 'quiz', label: 'Quiz' },
  ];
  protected readonly diagrams: Option<DiagramKind>[] = [
    { value: 'bar_chart', label: 'Bar chart' },
    { value: 'line_chart', label: 'Line chart' },
    { value: 'equation', label: 'Equations' },
    { value: 'flow', label: 'Flow' },
    { value: 'function_plot', label: 'Function plot' },
  ];

  /** AI pictures are on for the mode being made. */
  protected readonly replacing = computed(
    () =>
      (this.store.mode() === 'slides' ? this.store.slidesAi() : this.store.lessonAi()).pictures
        .mode === 'replace',
  );
  protected readonly pictureNote = computed(() => {
    const n = this.store.figureCount();
    if (!n) return 'These slides have no pictures, so nothing is sent to the image model.';
    return `Up to ${n} ${n === 1 ? 'picture' : 'pictures'} in these slides · one image model call each · charts and diagrams are skipped`;
  });

  /** Creative slides: what the AI pictures cost at most. */
  protected readonly creativeNote = computed(() => {
    const n = this.store.creativeAi().pictures;
    return `Up to ${n} ${n === 1 ? 'picture' : 'pictures'} · one image model call each · the cost is on the Review step`;
  });

  constructor() {
    effect(() => {
      this.store.slidesAi();
      this.store.lessonAi();
      this.store.creativeAi();
      this.store.save();
    });
  }

  protected setLevel(value: string): void {
    this.store.slidesAi.update((ai) => ({ ...ai, change_level: value as ChangeLevel }));
  }

  protected setLayout(value: SlideLayout, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.slidesAi.update((ai) => ({ ...ai, layouts: toggled(ai.layouts, value, on) }));
  }

  protected setSlidesFigures(value: string): void {
    this.store.slidesAi.update((ai) => ({ ...ai, figure_mode: value as FigureMode }));
  }

  protected setSlidesPictures(pictures: PictureSettings): void {
    this.store.slidesAi.update((ai) => ({ ...ai, pictures }));
  }

  protected setLessonPictures(pictures: PictureSettings): void {
    this.store.lessonAi.update((ai) => ({ ...ai, pictures }));
  }

  protected setStructure(value: string): void {
    this.store.lessonAi.update((ai) => ({ ...ai, structure: value as 'free' | 'keep' }));
  }

  protected setComponent(value: LessonComponent, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.lessonAi.update((ai) => ({ ...ai, components: toggled(ai.components, value, on) }));
  }

  protected setExplanations(event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.lessonAi.update((ai) => ({ ...ai, ai_explanations: on }));
  }

  protected setLessonFigures(value: string): void {
    this.store.lessonAi.update((ai) => ({ ...ai, figure_mode: value as FigureMode }));
  }

  protected setDiagram(value: DiagramKind, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.lessonAi.update((ai) => ({
      ...ai,
      diagram_kinds: toggled(ai.diagram_kinds, value, on),
    }));
  }

  protected setUnverified(value: string): void {
    this.store.lessonAi.update((ai) => ({
      ...ai,
      unverified: value as 'keep_original' | 'show_with_warning',
    }));
  }

  protected setShowOriginal(event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.lessonAi.update((ai) => ({ ...ai, show_original_button: on }));
  }

  protected setCreative(settings: CreativeSettings): void {
    this.store.creativeAi.update((ai) => ({ ...ai, ...settings }));
  }

  protected setCreativeLayout(value: SlideLayout, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.store.creativeAi.update((ai) => ({ ...ai, layouts: toggled(ai.layouts, value, on) }));
  }

  protected recommended(): void {
    if (this.store.mode() === 'creative') {
      // The footer is part of the look, not an AI setting, so it stays as chosen.
      this.store.creativeAi.update((ai) => ({ ...RECOMMENDED_CREATIVE_AI, footer: ai.footer }));
    } else if (this.store.mode() === 'slides') this.store.slidesAi.set(RECOMMENDED_SLIDES_AI);
    // The page style is how students read the lecture, not an AI setting, so it stays as chosen.
    else this.store.lessonAi.set({ ...RECOMMENDED_LESSON_AI });
  }
}
