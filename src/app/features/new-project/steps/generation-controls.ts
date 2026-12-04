import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import {
  ALL_VISUAL_CATEGORIES,
  DEFAULT_ACADEMIC_CONFIG,
  GenerationConfig,
} from '../../../core/models/wizard.model';
import { WizardStore } from '../wizard.store';

/** The ways to make a PDF into slides. Each sets every generation setting at once. */
export type PdfSlidesChoice = 'ai' | 'my_file' | 'keep' | 'more';

interface Choice {
  id: PdfSlidesChoice;
  label: string;
  desc: string;
  checks: string;
}

const CHOICES: readonly Choice[] = [
  {
    id: 'ai',
    label: 'Add teaching aids',
    desc: 'The AI plans the lesson and adds a graphic where it helps. Your figures are kept.',
    checks: 'New claims are available for review. You can look up outside evidence in the editor.',
  },
  {
    id: 'my_file',
    label: 'Use only my file (Recommended)',
    desc: 'Your text and figures only. No new pictures or diagrams.',
    checks: 'Checked against your file only. No outside checks or searches.',
  },
  {
    id: 'keep',
    label: 'Keep my content, add visuals',
    desc: 'Your equations, tables, numbers and figures always stay, and long text is shortened into clear points. New pictures are added beside them, each with its explanation, never in their place.',
    checks: 'Checked against your file only. No new claims or examples.',
  },
  {
    id: 'more',
    label: 'Fully illustrated',
    desc: 'A graphic on every content slide, from known sources first. Takes longer and costs a little more.',
    checks: 'Uses the same evidence checks as Add teaching aids.',
  },
];

/** The settings each choice stands for. */
export function choiceConfig(choice: PdfSlidesChoice, current: GenerationConfig): GenerationConfig {
  const presentation = {
    ...current.presentation,
    control_mode: 'smart_auto' as const,
    presentation_mode: 'smart_auto' as const,
    audience_level: 'auto' as const,
    detail_level: 'auto' as const,
  };
  if (choice === 'keep') {
    // Visuals on, but the words checked against the file only: the backend keeps every point of the source
    // and never lets a new picture take a slide's text (Razan, 4 December 2026).
    return {
      ...current,
      plan_action: 'accept',
      presentation,
      output: { ...current.output, institutional_branding: true },
      visualization: {
        visual_mode: 'smart_auto',
        allowed_categories: ALL_VISUAL_CATEGORIES.map((c) => c.id),
        visual_density: 'adaptive',
      },
      academic: {
        ...DEFAULT_ACADEMIC_CONFIG,
        verification_level: 'source_only',
        external_evidence_retrieval: false,
        research_enrichment: false,
      },
    };
  }
  if (choice === 'my_file') {
    return {
      ...current,
      plan_action: 'accept',
      presentation,
      output: { ...current.output, institutional_branding: true },
      visualization: {
        visual_mode: 'source_only',
        allowed_categories: [],
        visual_density: 'minimal',
      },
      academic: {
        ...DEFAULT_ACADEMIC_CONFIG,
        verification_level: 'source_only',
        external_evidence_retrieval: false,
        research_enrichment: false,
      },
    };
  }
  return {
    ...current,
    plan_action: 'accept',
    presentation,
    output: { ...current.output, institutional_branding: true },
    visualization: {
      visual_mode: 'smart_auto',
      allowed_categories: ALL_VISUAL_CATEGORIES.map((c) => c.id),
      visual_density: choice === 'more' ? 'visual_rich' : 'adaptive',
    },
    academic: {
      ...DEFAULT_ACADEMIC_CONFIG,
      verification_level: 'smart_academic',
      external_evidence_retrieval: false,
      manual_evidence_retrieval: true,
      supplementary_explanations: true,
      additional_examples: true,
    },
  };
}

/** Which choice the settings match; a draft saved with the older, finer settings shows as the closest. */
export function currentChoice(config: GenerationConfig): PdfSlidesChoice {
  const mode = config.visualization.visual_mode;
  if (mode === 'source_only' || mode === 'none') return 'my_file';
  if (config.academic?.verification_level === 'source_only') return 'keep';
  return config.visualization.visual_density === 'visual_rich' ? 'more' : 'ai';
}

/** Step 5: choose how much to add to the uploaded PDF. */
@Component({
  selector: 'ss-generation-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .gc-grid {
      display: grid;
      gap: 10px;
      margin-bottom: 22px;
    }
    .gc-opt {
      display: flex;
      flex-direction: column;
      gap: 4px;
      text-align: left;
      padding: 14px 16px;
      border-radius: 10px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface);
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .gc-opt:hover {
      background: var(--color-hover);
    }
    .gc-opt.on {
      border-color: var(--color-brand-primary);
      background: var(--color-info-tint);
    }
    .gc-opt strong {
      font-size: 0.95rem;
    }
    .gc-opt span {
      font-size: 0.84rem;
      color: var(--color-text-secondary);
    }
    .gc-opt .gc-checks {
      font-size: 0.8rem;
      color: var(--color-success);
    }
  `,
  template: `
    <div class="gc-grid" role="radiogroup" aria-label="How the slides are made">
      @for (c of choices; track c.id) {
        <button
          type="button"
          role="radio"
          class="gc-opt"
          [attr.aria-checked]="(choice() === 'more' ? 'ai' : choice()) === c.id"
          [class.on]="(choice() === 'more' ? 'ai' : choice()) === c.id"
          (click)="choose(c.id)"
        >
          <strong>{{ c.label }}</strong>
          <span>{{ c.desc }}</span>
          <span class="gc-checks">{{ c.checks }}</span>
        </button>
      }
    </div>
    @if (choice() === 'ai' || choice() === 'more') {
      <details [open]="choice() === 'more'">
        <summary>Advanced</summary>
        <label>
          <input
            type="checkbox"
            [checked]="choice() === 'more'"
            (change)="choose(choice() === 'more' ? 'ai' : 'more')"
          />
          {{ more.label }}. {{ more.desc }}
        </label>
      </details>
    }
  `,
})
export class GenerationControls {
  protected readonly store = inject(WizardStore);
  protected readonly choices = [CHOICES[1], CHOICES[2], CHOICES[0]];
  protected readonly more = CHOICES[3];
  protected readonly choice = computed(() => currentChoice(this.store.generationConfig()));

  protected choose(choice: PdfSlidesChoice): void {
    this.store.generationConfig.update((c) => choiceConfig(choice, c));
  }
}
