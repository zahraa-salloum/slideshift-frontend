import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';

import { WizardApi } from '../../../core/data/wizard.api';
import {
  ALL_VISUAL_CATEGORIES,
  AcademicVerificationConfig,
  AudienceLevel,
  ControlMode,
  DEFAULT_ACADEMIC_CONFIG,
  DetailLevel,
  PresentationMode,
  ProposedPlan,
  VerificationLevel,
  VisualCategory,
  VisualDensity,
  VisualMode,
} from '../../../core/models/wizard.model';
import { WizardStore } from '../wizard.store';

const CONTROL_MODES: readonly { id: ControlMode; label: string; desc: string }[] = [
  {
    id: 'smart_auto',
    label: 'Smart Auto (Recommended)',
    desc: 'AI detects subject, teaching style, pacing, and visual opportunities automatically.',
  },
  {
    id: 'ai_assisted_custom',
    label: 'AI-Assisted Custom',
    desc: 'Set your key preferences while AI optimizes everything left on Auto.',
  },
  {
    id: 'manual',
    label: 'Manual Control',
    desc: 'Explicitly control teaching style, audience, detail, and visual preferences.',
  },
];

const PRESENTATION_MODES: readonly { id: PresentationMode; label: string }[] = [
  { id: 'smart_auto', label: 'Auto (AI Recommended)' },
  { id: 'academic_lecture', label: 'Academic Lecture' },
  { id: 'problem_solving', label: 'Problem-Solving Workshop' },
  { id: 'concept_explainer', label: 'Concept Explainer' },
  { id: 'exam_revision', label: 'Exam Revision' },
  { id: 'visual_learning', label: 'Visual Learning' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'interactive_learning', label: 'Interactive Learning' },
];

const VISUAL_MODES: readonly { id: VisualMode; label: string; desc: string }[] = [
  { id: 'smart_auto', label: 'Smart Auto Visuals', desc: 'Generate helpful grounded visuals where needed.' },
  { id: 'custom', label: 'Custom Preferences', desc: 'Choose permitted visual types & density.' },
  { id: 'source_only', label: 'Original Source Figures Only', desc: 'Keep source figures; no new visuals.' },
  { id: 'none', label: 'No Supplementary Visuals', desc: 'Text, math & tables only.' },
];

const VISUAL_DENSITIES: readonly { id: VisualDensity; label: string }[] = [
  { id: 'adaptive', label: 'Adaptive' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'visual_rich', label: 'Visual-Rich' },
];

/**
 * Phase 2.0: Intelligent Generation Controls.
 * Renders Presentation Control (Smart Auto / AI-Assisted Custom / Manual), AI Plan Preview,
 * Independent Visualization Control, and functional Output/Design toggles.
 */
@Component({
  selector: 'ss-generation-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .gc-wrap { display: flex; flex-direction: column; gap: 18px; margin-bottom: 22px; }
    .gc-card { border: 1px solid var(--border, #e2e8f0); border-radius: 12px; padding: 16px 18px; background: var(--surface, #fff); }
    .gc-card.preview { background: #f8fafc; border-color: #cbd5e1; }
    .gc-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    .gc-title { font-weight: 700; font-size: 1rem; margin: 0; }
    .gc-badge { font-size: 0.75rem; font-weight: 600; padding: 2px 9px; border-radius: 999px; background: #e0f2fe; color: #0369a1; }
    .gc-hint { font-size: 0.85rem; color: var(--muted, #475569); margin: 0 0 12px; }
    .gc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }
    .gc-opt { display: flex; flex-direction: column; gap: 4px; text-align: left; padding: 11px 13px; border-radius: 10px; border: 1.5px solid #cbd5e1; background: #fff; cursor: pointer; }
    .gc-opt.on { border-color: var(--primary, #0b6e85); background: #f0f9ff; }
    .gc-opt strong { font-size: 0.9rem; }
    .gc-opt span { font-size: 0.78rem; color: #475569; }
    .gc-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 12px; }
    .gc-field { display: flex; flex-direction: column; gap: 5px; font-size: 0.85rem; }
    .gc-field select { padding: 8px 10px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.88rem; }
    .gc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .gc-chip { padding: 5px 11px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.8rem; cursor: pointer; }
    .gc-chip.on { background: var(--primary, #0b6e85); color: #fff; border-color: var(--primary, #0b6e85); }
    .gc-checks { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .gc-check { display: flex; align-items: flex-start; gap: 8px; font-size: 0.86rem; cursor: pointer; }
    .gc-plan-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; font-size: 0.82rem; }
    .gc-pill { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 4px 10px; }
    .gc-seq { margin: 6px 0 10px; padding-left: 18px; font-size: 0.84rem; color: #334155; }
    .gc-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .gc-btn { padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .gc-btn.primary { background: var(--primary, #0b6e85); color: #fff; border-color: var(--primary, #0b6e85); }
    .gc-integrity { font-size: 0.78rem; color: #0f766e; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 8px 12px; }
  `,
  template: `
    <div class="gc-wrap">
      <!-- 1. AI Recommendation & Preview (zero extra LLM calls) -->
      @if (plan(); as p) {
        <section class="gc-card preview" aria-label="AI Recommended Presentation Plan">
          <div class="gc-head">
            <h2 class="gc-title">AI Recommended Plan Preview</h2>
            <span class="gc-badge">{{ p.subject_label }}</span>
          </div>
          <div class="gc-plan-meta">
            <span class="gc-pill"><strong>Mode:</strong> {{ p.recommended_mode_label }}</span>
            <span class="gc-pill"><strong>Audience:</strong> {{ p.suggested_audience }}</span>
            <span class="gc-pill"><strong>Detail:</strong> {{ p.suggested_detail }}</span>
            <span class="gc-pill"><strong>Est. slides:</strong> ~{{ p.estimated_slide_count }}</span>
            <span class="gc-pill"><strong>Visual opportunities:</strong> {{ p.visualization_opportunities.length }}</span>
          </div>
          @if (p.proposed_teaching_sequence.length) {
            <ol class="gc-seq">
              @for (step of p.proposed_teaching_sequence; track step) {
                <li>{{ step }}</li>
              }
            </ol>
          }
          <div class="gc-actions">
            <button type="button" class="gc-btn" [class.primary]="cfg().plan_action === 'accept'" (click)="acceptPlan(p)">
              Accept Recommendation
            </button>
            <button type="button" class="gc-btn" [class.primary]="cfg().plan_action === 'edit'" (click)="customizePlan(p)">
              Customize Plan
            </button>
            <button type="button" class="gc-btn" [class.primary]="cfg().plan_action === 'bypass'" (click)="bypassPlan()">
              Bypass Preview
            </button>
          </div>
        </section>
      }

      <!-- 2. Presentation Control -->
      <section class="gc-card" aria-label="Presentation Control">
        <div class="gc-head">
          <h2 class="gc-title">1. Presentation Control</h2>
          <span class="gc-badge">{{ cfg().presentation.control_mode.replace('_', ' ') }}</span>
        </div>
        <p class="gc-hint">Choose whether AI decides the teaching strategy or you customize it manually.</p>
        <div class="gc-grid">
          @for (m of controlModes; track m.id) {
            <button
              type="button"
              class="gc-opt"
              [class.on]="cfg().presentation.control_mode === m.id"
              (click)="setControlMode(m.id)"
            >
              <strong>{{ m.label }}</strong>
              <span>{{ m.desc }}</span>
            </button>
          }
        </div>

        @if (cfg().presentation.control_mode !== 'smart_auto') {
          <div class="gc-row">
            <label class="gc-field">
              <span>Educational Mode</span>
              <select
                [value]="cfg().presentation.presentation_mode"
                (change)="setPresMode($any($event.target).value)"
              >
                @for (pm of presentationModes; track pm.id) {
                  <option [value]="pm.id">{{ pm.label }}</option>
                }
              </select>
            </label>
            <label class="gc-field">
              <span>Audience Level</span>
              <select
                [value]="cfg().presentation.audience_level"
                (change)="setAudience($any($event.target).value)"
              >
                <option value="auto">Auto (AI Suggested)</option>
                <option value="school">School</option>
                <option value="undergraduate">Undergraduate</option>
                <option value="graduate">Graduate</option>
                <option value="general">General</option>
              </select>
            </label>
            <label class="gc-field">
              <span>Detail Level</span>
              <select
                [value]="cfg().presentation.detail_level"
                (change)="setDetail($any($event.target).value)"
              >
                <option value="auto">Auto (AI Suggested)</option>
                <option value="concise">Concise</option>
                <option value="balanced">Balanced</option>
                <option value="comprehensive">Comprehensive</option>
              </select>
            </label>
          </div>
        }
      </section>

      <!-- 3. Independent Visualization Control -->
      <section class="gc-card" aria-label="Visualization Control">
        <div class="gc-head">
          <h2 class="gc-title">2. Visuals & Diagrams Control</h2>
          <span class="gc-badge">{{ cfg().visualization.visual_density }}</span>
        </div>
        <p class="gc-hint">
          Independently control supplementary educational diagrams. Selected categories are permitted preferences, not mandatory quotas.
        </p>
        <div class="gc-grid">
          @for (vm of visualModes; track vm.id) {
            <button
              type="button"
              class="gc-opt"
              [class.on]="cfg().visualization.visual_mode === vm.id"
              (click)="setVisualMode(vm.id)"
            >
              <strong>{{ vm.label }}</strong>
              <span>{{ vm.desc }}</span>
            </button>
          }
        </div>

        @if (cfg().visualization.visual_mode === 'smart_auto' || cfg().visualization.visual_mode === 'custom') {
          <div class="gc-row">
            <label class="gc-field">
              <span>Visual Density</span>
              <select
                [value]="cfg().visualization.visual_density"
                (change)="setVisualDensity($any($event.target).value)"
              >
                @for (d of visualDensities; track d.id) {
                  <option [value]="d.id">{{ d.label }}</option>
                }
              </select>
            </label>
          </div>
        }

        @if (cfg().visualization.visual_mode === 'custom') {
          <div class="gc-chips" role="group" aria-label="Permitted visual categories">
            @for (cat of visualCategories; track cat.id) {
              <button
                type="button"
                class="gc-chip"
                [class.on]="hasCategory(cat.id)"
                (click)="toggleCategory(cat.id)"
              >
                {{ cat.label }}
              </button>
            }
          </div>
        }
      </section>

      <!-- 4. Output & Design Controls -->
      <section class="gc-card" aria-label="Output Options">
        <div class="gc-head">
          <h2 class="gc-title">3. Output & Export Options</h2>
          <span class="gc-badge">{{ (cfg().output.export_profile ?? 'universal').replace('_', ' ') }}</span>
        </div>
        <div class="gc-row" style="margin-top: 0; margin-bottom: 12px;">
          <label class="gc-field">
            <span>PowerPoint Export Profile</span>
            <select
              [value]="cfg().output.export_profile ?? 'universal'"
              (change)="setExportProfile($any($event.target).value)"
            >
              <option value="universal">Universal PPTX (PowerPoint + Google Slides — Recommended)</option>
              <option value="native_powerpoint">Native PowerPoint (Editable SmartArt and Equations)</option>
              <option value="perfect_fidelity">Perfect Fidelity (High-DPI Image Slides)</option>
            </select>
          </label>
        </div>
        <div class="gc-checks">
          <label class="gc-check">
            <input
              type="checkbox"
              [checked]="cfg().output.speaker_notes"
              (change)="setOutput('speaker_notes', $any($event.target).checked)"
            />
            <span>Include Instructor Speaker Notes</span>
          </label>
          <label class="gc-check">
            <input
              type="checkbox"
              [checked]="cfg().output.knowledge_checks"
              (change)="setOutput('knowledge_checks', $any($event.target).checked)"
            />
            <span>Include Formative Knowledge Checks</span>
          </label>
          <label class="gc-check">
            <input
              type="checkbox"
              [checked]="cfg().output.institutional_branding"
              (change)="setOutput('institutional_branding', $any($event.target).checked)"
            />
            <span>Apply Course Institutional Branding (off by default)</span>
          </label>
        </div>
      </section>

      <!-- 4. Academic Intelligence & Scientific Verification -->
      <section class="gc-card" aria-label="Academic Intelligence">
        <div class="gc-head">
          <h2 class="gc-title">4. Academic Intelligence &amp; Equation Verification</h2>
          <span class="gc-badge">{{ acad().verification_level.replace('_', ' ') }}</span>
        </div>
        <p class="gc-hint">
          Verify scientific claims, equations, physical constants, and units. Source-only mode never performs external searches.
        </p>
        <div class="gc-grid">
          <button
            type="button"
            class="gc-opt"
            [class.on]="acad().verification_level === 'source_only'"
            (click)="setVerificationLevel('source_only')"
          >
            <strong>Source-Only Verification</strong>
            <span>Checks source fidelity &amp; local SymPy math only. No external web/literature search. (+0s, $0.00)</span>
          </button>
          <button
            type="button"
            class="gc-opt"
            [class.on]="acad().verification_level === 'smart_academic'"
            (click)="setVerificationLevel('smart_academic')"
          >
            <strong>Smart Academic (Recommended)</strong>
            <span>Verifies claims, equations, constants &amp; retrieves OpenAlex/Crossref references for flagged items. (~+5s, &lt;$0.01)</span>
          </button>
          <button
            type="button"
            class="gc-opt"
            [class.on]="acad().verification_level === 'deep_scientific'"
            (click)="setVerificationLevel('deep_scientific')"
          >
            <strong>Deep Scientific Verification</strong>
            <span>Exhaustive equation, dimensional &amp; literature cross-checking with expanded references. (~+12s, ~$0.02)</span>
          </button>
        </div>

        <details style="margin-top: 12px;">
          <summary style="cursor: pointer; font-size: 0.85rem; font-weight: 600; color: #334155;">
            Configure verification &amp; enrichment checks (9 controls)
          </summary>
          <div class="gc-checks" style="margin-top: 10px;">
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().scientific_factual_verification" (change)="setAcad('scientific_factual_verification', $any($event.target).checked)" />
              <span>Scientific factual verification</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().mathematical_equation_verification" (change)="setAcad('mathematical_equation_verification', $any($event.target).checked)" />
              <span>Mathematical equation verification</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().scientific_constants_units" (change)="setAcad('scientific_constants_units', $any($event.target).checked)" />
              <span>Scientific constants &amp; units</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().scientific_illustration_verification" (change)="setAcad('scientific_illustration_verification', $any($event.target).checked)" />
              <span>Scientific illustration verification</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().outdated_information_detection" (change)="setAcad('outdated_information_detection', $any($event.target).checked)" />
              <span>Outdated information detection</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().external_evidence_retrieval" [disabled]="acad().verification_level === 'source_only'" (change)="setAcad('external_evidence_retrieval', $any($event.target).checked)" />
              <span>External academic evidence retrieval</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().supplementary_explanations" (change)="setAcad('supplementary_explanations', $any($event.target).checked)" />
              <span>Supplementary academic explanations</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().additional_examples" (change)="setAcad('additional_examples', $any($event.target).checked)" />
              <span>Additional educational examples</span>
            </label>
            <label class="gc-check">
              <input type="checkbox" [checked]="acad().research_enrichment" [disabled]="acad().verification_level === 'source_only'" (change)="setAcad('research_enrichment', $any($event.target).checked)" />
              <span>Research enrichment</span>
            </label>
          </div>
        </details>
      </section>

      <div class="gc-integrity">
        Mandatory Scientific Integrity, Source Preservation & Math Render Validation remain active in all modes.
      </div>
    </div>
  `,
})
export class GenerationControls {
  protected readonly store = inject(WizardStore);
  private readonly api = inject(WizardApi);

  protected readonly controlModes = CONTROL_MODES;
  protected readonly presentationModes = PRESENTATION_MODES;
  protected readonly visualModes = VISUAL_MODES;
  protected readonly visualDensities = VISUAL_DENSITIES;
  protected readonly visualCategories = ALL_VISUAL_CATEGORIES;

  protected readonly cfg = computed(() => this.store.generationConfig());
  protected readonly acad = computed<AcademicVerificationConfig>(() => ({
    ...DEFAULT_ACADEMIC_CONFIG,
    ...(this.cfg().academic ?? {}),
  }));
  protected readonly plan = signal<ProposedPlan | null>(null);

  constructor() {
    effect(() => {
      const deck = this.store.deck();
      const slides = [...this.store.selected()].sort((a, b) => a - b);
      if (!deck || !slides.length) return;
      this.api.recommendPlan(deck.id, slides).subscribe({
        next: (p) => this.plan.set(p),
        error: () => this.plan.set(null),
      });
    });
  }

  protected acceptPlan(p: ProposedPlan): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      plan_action: 'accept',
      presentation: {
        ...c.presentation,
        control_mode: 'smart_auto',
        presentation_mode: p.recommended_mode,
        audience_level: p.suggested_audience,
        detail_level: p.suggested_detail,
        teaching_sequence: [...p.proposed_teaching_sequence],
      },
    }));
  }

  protected customizePlan(p: ProposedPlan): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      plan_action: 'edit',
      presentation: {
        ...c.presentation,
        control_mode: 'ai_assisted_custom',
        presentation_mode: p.recommended_mode,
        audience_level: p.suggested_audience,
        detail_level: p.suggested_detail,
      },
    }));
  }

  protected bypassPlan(): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      plan_action: 'bypass',
      presentation: { ...c.presentation, control_mode: 'smart_auto' },
    }));
  }

  protected setControlMode(mode: ControlMode): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      presentation: { ...c.presentation, control_mode: mode },
    }));
  }

  protected setPresMode(mode: PresentationMode): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      presentation: { ...c.presentation, presentation_mode: mode },
    }));
  }

  protected setAudience(level: AudienceLevel): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      presentation: { ...c.presentation, audience_level: level },
    }));
  }

  protected setDetail(level: DetailLevel): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      presentation: { ...c.presentation, detail_level: level },
    }));
  }

  protected setVisualMode(mode: VisualMode): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      visualization: { ...c.visualization, visual_mode: mode },
    }));
  }

  protected setVisualDensity(density: VisualDensity): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      visualization: { ...c.visualization, visual_density: density },
    }));
  }

  protected hasCategory(cat: VisualCategory): boolean {
    return this.cfg().visualization.allowed_categories.includes(cat);
  }

  protected toggleCategory(cat: VisualCategory): void {
    this.store.generationConfig.update((c) => {
      const cur = c.visualization.allowed_categories;
      const next = cur.includes(cat) ? cur.filter((x) => x !== cat) : [...cur, cat];
      return { ...c, visualization: { ...c.visualization, allowed_categories: next } };
    });
  }

  protected setExportProfile(profile: 'universal' | 'native_powerpoint' | 'perfect_fidelity'): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      output: {
        ...c.output,
        export_profile: profile,
        editable_equations: profile === 'native_powerpoint',
      },
    }));
  }

  protected setOutput(
    key: 'editable_equations' | 'speaker_notes' | 'knowledge_checks' | 'institutional_branding',
    value: boolean,
  ): void {
    this.store.generationConfig.update((c) => ({
      ...c,
      output: { ...c.output, [key]: value },
    }));
  }

  protected setVerificationLevel(level: VerificationLevel): void {
    this.store.generationConfig.update((c) => {
      const cur = { ...DEFAULT_ACADEMIC_CONFIG, ...(c.academic ?? {}) };
      const external = level === 'source_only' ? false : true;
      return {
        ...c,
        academic: {
          ...cur,
          verification_level: level,
          external_evidence_retrieval: external,
          research_enrichment: level === 'deep_scientific' ? true : (level === 'source_only' ? false : cur.research_enrichment),
        },
      };
    });
  }

  protected setAcad(key: keyof Omit<AcademicVerificationConfig, 'verification_level'>, value: boolean): void {
    this.store.generationConfig.update((c) => {
      const cur = { ...DEFAULT_ACADEMIC_CONFIG, ...(c.academic ?? {}) };
      return { ...c, academic: { ...cur, [key]: value } };
    });
  }
}
