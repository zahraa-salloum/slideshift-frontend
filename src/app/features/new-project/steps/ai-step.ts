import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { slidesChoices } from '../../../core/models/project.model';

import { Button } from '../../../shared/ui/button/button';
import {
  RECOMMENDED_CREATIVE_AI,
  RECOMMENDED_LESSON_AI,
  RECOMMENDED_SLIDES_AI,
  RECOMMENDED_VIDEO_AI,
  WizardStore,
} from '../wizard.store';
import { AiChoices } from './ai-choices';
import { GenerationControls, choiceConfig } from './generation-controls';
import { VideoOptions } from './video-options';

/** Step 5: how far the AI may go. Every change is still approved in the editor. */
@Component({
  selector: 'ss-ai-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, AiChoices, GenerationControls, VideoOptions],
  templateUrl: './ai-step.html',
  styleUrls: ['./step.css'],
})
export class AiStep {
  protected readonly store = inject(WizardStore);

  /** AI pictures are on for the mode being made. */
  protected readonly replacing = computed(
    () =>
      (slidesChoices(this.store.mode()) ? this.store.slidesAi() : this.store.lessonAi()).pictures
        .mode === 'replace',
  );

  constructor() {
    effect(() => {
      this.store.slidesAi();
      this.store.lessonAi();
      this.store.creativeAi();
      this.store.videoAi();
      this.store.generationConfig();
      this.store.save();
    });
  }

  protected recommended(): void {
    if (this.store.mode() === 'video') {
      // The earlier chapter and setup steps own these choices.
      this.store.videoAi.update(({ chapters, minutes, voice, animation, mp4 }) => ({
        ...RECOMMENDED_VIDEO_AI, chapters, minutes, voice, animation, mp4,
      }));
    } else if (this.store.mode() === 'creative') {
      // The footer is part of the look, not an AI setting, so it stays as chosen.
      this.store.creativeAi.update((ai) => ({ ...RECOMMENDED_CREATIVE_AI, footer: ai.footer }));
    } else if (slidesChoices(this.store.mode())) {
      this.store.slidesAi.set(RECOMMENDED_SLIDES_AI);
      if (this.store.mode() === 'pdf_slides')
        this.store.generationConfig.update((c) => choiceConfig('my_file', c));
    }
    // The page style is how students read the lecture, not an AI setting, so it stays as chosen.
    else this.store.lessonAi.set({ ...RECOMMENDED_LESSON_AI });
  }
}
