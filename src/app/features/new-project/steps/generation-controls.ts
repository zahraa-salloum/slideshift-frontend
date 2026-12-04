import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import {
  ALL_VISUAL_CATEGORIES,
  DEFAULT_ACADEMIC_CONFIG,
  GenerationConfig,
} from '../../../core/models/wizard.model';
import { WizardStore } from '../wizard.store';

/** The three ways to make a PDF into slides. Each sets every generation setting at once. */
export type PdfSlidesChoice = 'ai' | 'my_file' | 'more';

interface Choice {
  id: PdfSlidesChoice;
  label: string;
  desc: string;
  checks: string;
}

const CHOICES: readonly Choice[] = [
  {
    id: 'ai',
    label: 'Let the AI decide (Recommended)',
    desc: 'The AI plans the lesson and adds a graphic where it helps. Your figures are kept.',
    checks: 'Checked against your file, with outside references for anything not in it.',
  },
  {
    id: 'my_file',
    label: 'Only my file',
    desc: 'Your text and figures only. No new pictures or diagrams.',
    checks: 'Checked against your file only. No outside checks or searches.',
  },
  {
    id: 'more',
    label: 'Fully illustrated',
    desc: 'A graphic on every content slide, from known sources first. Takes longer and costs a little more.',
    checks: 'Checked against your file and outside references, equations in depth.',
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
      verification_level: choice === 'more' ? 'deep_scientific' : 'smart_academic',
    },
  };
}

/** Which choice the settings match; a draft saved with the older, finer settings shows as the closest. */
export function currentChoice(config: GenerationConfig): PdfSlidesChoice {
  const mode = config.visualization.visual_mode;
  if (mode === 'source_only' || mode === 'none') return 'my_file';
  return config.visualization.visual_density === 'visual_rich' ? 'more' : 'ai';
}

/**
 * Step 5 for PDF to Slides: one choice of three. The finer controls (teaching mode, audience, visual
 * categories, export profile, nine verification switches) were removed on 2 December 2026: they were
 * hard to follow, and the recommended values are what the lab runs showed work best.
 */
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
          [attr.aria-checked]="choice() === c.id"
          [class.on]="choice() === c.id"
          (click)="choose(c.id)"
        >
          <strong>{{ c.label }}</strong>
          <span>{{ c.desc }}</span>
          <span class="gc-checks">{{ c.checks }}</span>
        </button>
      }
    </div>
  `,
})
export class GenerationControls {
  protected readonly store = inject(WizardStore);
  protected readonly choices = CHOICES;
  protected readonly choice = computed(() => currentChoice(this.store.generationConfig()));

  protected choose(choice: PdfSlidesChoice): void {
    this.store.generationConfig.update((c) => choiceConfig(choice, c));
  }
}
