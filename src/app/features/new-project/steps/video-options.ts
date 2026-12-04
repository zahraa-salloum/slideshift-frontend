import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { VideoAiSettings } from '../../../core/models/wizard.model';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { WizardStore } from '../wizard.store';

/** The choices of a Video project: length, explanations, questions and who animates. */
@Component({
  selector: 'ss-video-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard],
  template: `
    @if (section() === "setup") {
    <section class="group" aria-labelledby="video-length">
      <h2 id="video-length" class="text-h3">Maximum duration per chapter</h2>
      <div class="segmented" role="radiogroup" aria-labelledby="video-length">
        @for (minutes of lengths; track minutes) {
          <button
            type="button"
            role="radio"
            class="segment"
            [class.segment--on]="ai().minutes === minutes"
            [attr.aria-checked]="ai().minutes === minutes"
            (click)="set({ minutes })"
          >
            {{ minutes }} min
          </button>
        }
      </div>
      <p class="hint">Shorter videos summarise. Longer ones explain more of each section.</p>
    </section>

    <section class="group" aria-labelledby="video-animation">
      <h2 id="video-animation" class="text-h3">Illustration style</h2>
      <div class="cards">
        <ss-choice-card
          name="animation"
          value="illustrated"
          title="Illustrated explainer"
          description="Animated illustrations and short teaching notes follow the narration. Source figures and equations stay in the video."
          [checked]="ai().animation === 'illustrated'"
          (picked)="set({ animation: 'illustrated' })"
        />
        <ss-choice-card
          name="animation"
          value="model"
          title="The AI, checked by code"
          description="Flows drawn arrow by arrow, ideas connected, zooms. Anything that fails the colour, text or overlap check is drawn by code instead."
          [checked]="ai().animation === 'model'"
          (picked)="set({ animation: 'model' })"
        />
        <ss-choice-card
          name="animation"
          value="code"
          title="Code only"
          description="Each section is built step by step as the voice names it. Uses simple layouts."
          [checked]="ai().animation === 'code'"
          (picked)="set({ animation: 'code' })"
        />
      </div>
    </section>

    <section class="group" aria-labelledby="video-voice">
      <h2 id="video-voice" class="text-h3">Narration voice</h2>
      <div class="segmented" role="radiogroup" aria-labelledby="video-voice">
        @for (choice of voices(); track choice.value) {
          <button
            type="button"
            role="radio"
            class="segment"
            [class.segment--on]="voiceNow() === choice.value"
            [attr.aria-checked]="voiceNow() === choice.value"
            (click)="set({ voice: choice.value })"
          >
            {{ choice.label }}
          </button>
        }
      </div>
      <p class="hint">Microsoft generates the narration from your script.</p>
    </section>
    <section class="group" aria-labelledby="video-export">
      <h2 id="video-export" class="text-h3">Video files</h2>
      <label class="toggle">
        <input type="checkbox" [checked]="ai().mp4 ?? ai().animation !== 'illustrated'"
          (change)="set({ mp4: checked($event) })" />
        <span>
          <strong>Render an MP4 before opening the player</strong>
          <span class="hint">MP4 export renders every video frame and can add several minutes. The interactive player is faster and includes captions.</span>
        </span>
      </label>
    </section>

    } @else {
    @if (ai().animation === 'illustrated') {
      <section class="group" aria-labelledby="video-art">
        <h2 id="video-art" class="text-h3">Source for illustrations</h2>
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="ai().online_art ?? false"
            (change)="set({ online_art: checked($event) })"
          />
          <span>
            <strong>Look up public illustrations</strong>
            <span class="hint"
              >Uses public topic terms to find diagrams on Wikimedia Commons. When a suitable image
              is unavailable, SlideShift draws a simple illustration.</span
            >
          </span>
        </label>
      </section>

      <section class="group" aria-labelledby="video-visuals">
        <h2 id="video-visuals" class="text-h3">How many scenes show a picture?</h2>
        <div class="segmented" role="radiogroup" aria-labelledby="video-visuals">
          @for (level of visualLevels; track level.value) {
            <button
              type="button"
              role="radio"
              class="segment"
              [class.segment--on]="(ai().visuals ?? 'balanced') === level.value"
              [attr.aria-checked]="(ai().visuals ?? 'balanced') === level.value"
              (click)="set({ visuals: level.value })"
            >
              {{ level.label }}
            </button>
          }
        </div>
        <p class="hint">
          Each scene uses the book's own figure first, then a diagram drawn from the slide, then a
          matching illustration.
        </p>
        <label class="toggle">
          <input
            type="checkbox"
            [checked]="ai().ai_images ?? false"
            (change)="set({ ai_images: checked($event) })"
          />
          <span>
            <strong>AI images for the other scenes</strong>
            <span class="hint"
              >An image model draws a picture with no writing in it, captioned "AI generated image".
              You approve each one. A short description of the scene is sent to the image provider,
              and each image costs about 3 cents.</span
            >
          </span>
        </label>
        @if (ai().ai_images ?? false) {
          <label class="limit">
            <span>At most</span>
            <input
              type="number"
              min="0"
              max="20"
              [value]="ai().ai_image_limit ?? 10"
              (change)="set({ ai_image_limit: limit($event) })"
            />
            <span>AI images per chapter</span>
          </label>
        }
      </section>
    }

    <section class="group" aria-labelledby="video-checks">
      <h2 id="video-checks" class="text-h3">Narration and fact checks</h2>
      <label class="toggle">
        <input
          type="checkbox"
          [checked]="ai().spoken_words ?? true"
          (change)="set({ spoken_words: checked($event) })"
        />
        <span>
          <strong>Say symbols in words</strong>
          <span class="hint"
            >The voice says v_BE as "the base to emitter voltage", as the book defines it. Captions
            keep the book's symbols. One small extra AI call per chapter.</span
          >
        </span>
      </label>
      <label class="toggle">
        <input
          type="checkbox"
          [checked]="ai().evidence ?? true"
          (change)="set({ evidence: checked($event) })"
        />
        <span>
          <strong>Check facts in published papers</strong>
          <span class="hint"
            >Each fact is searched in OpenAlex, Crossref and Europe PMC with a short query made from
            the claim only, never your document. A claim a paper contradicts is shown to you, not
            deleted. One small extra AI call per chapter.</span
          >
        </span>
      </label>
    </section>

    <section class="group">
      <h2 class="text-h3">While students watch</h2>
      <label class="toggle">
        <input
          type="checkbox"
          [checked]="ai().questions"
          (change)="set({ questions: checked($event) })"
        />
        <span>
          <strong>Questions that pause the video</strong>
          <span class="hint"
            >Quiz questions from the chapter appear after their section and wait for an
            answer.</span
          >
        </span>
      </label>
      <label class="toggle">
        <input
          type="checkbox"
          [checked]="ai().explanations"
          (change)="set({ explanations: checked($event) })"
        />
        <span>
          <strong>Explanations in the AI's own words</strong>
          <span class="hint"
            >One short example per section at most, labelled AI added, and you approve each
            one.</span
          >
        </span>
      </label>
    </section>
    }
  `,
  styles: `
    .group {
      margin-bottom: var(--space-8);
    }
    .group h2 {
      margin: 0 0 var(--space-3);
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: var(--space-4);
    }
    .hint {
      display: block;
      margin-top: var(--space-1);
      color: var(--color-text-secondary);
      font-size: 13px;
    }
    .toggle {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      margin-bottom: var(--space-4);
      cursor: pointer;
    }
    .limit {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      font-size: 14px;
    }
    .limit input {
      width: 64px;
    }
    .toggle input {
      width: 18px;
      height: 18px;
      margin-top: 2px;
      accent-color: var(--color-brand-primary);
    }
  `,
})
export class VideoOptions {
  readonly section = input<'setup' | 'advanced'>('advanced');
  private readonly store = inject(WizardStore);
  protected readonly ai = this.store.videoAi;
  protected readonly lengths = [3, 6, 10];
  protected readonly visualLevels: { value: 'few' | 'balanced' | 'many'; label: string }[] = [
    { value: 'few', label: 'A few' },
    { value: 'balanced', label: 'Most' },
    { value: 'many', label: 'Almost all' },
  ];

  /** The narration voices: natural ones only. The offline Windows voice sounded like a robot and was removed
   * (Razan, 29 November 2026); "worker" (no choice made) is Ava. */
  protected readonly voices = computed(() => [
    { value: 'edge_ava' as const, label: 'Ava' },
    { value: 'edge_emma' as const, label: 'Emma' },
  ]);
  protected readonly voiceNow = computed(() => {
    const voice = this.ai().voice ?? 'worker';
    return voice === 'worker' ? 'edge_ava' : voice;
  });

  /** The AI image limit typed by the lecturer, kept between 0 and 20. */
  protected limit(event: Event): number {
    const value = Math.round(Number((event.target as HTMLInputElement).value));
    return Number.isFinite(value) ? Math.min(20, Math.max(0, value)) : 10;
  }

  protected set(change: Partial<VideoAiSettings>): void {
    this.store.videoAi.update((ai) => ({
      ...ai,
      ...change,
      ...((ai.voice ?? 'worker') === 'worker' && !change.voice
        ? { voice: 'edge_ava' as const }
        : {}),
    }));
    this.store.save();
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
