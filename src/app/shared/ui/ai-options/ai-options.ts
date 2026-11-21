import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import {
  DiagramKind,
  FigureMode,
  LessonComponent,
  SlideLayout,
} from '../../../core/models/wizard.model';
import { ChoiceCard } from '../choice-card/choice-card';

/**
 * The choices of the wizard's "What may the AI do?" step that the course defaults also set, so
 * both show the same options in the same words (row 217). Picture and creative options have their
 * own components (picture-options, creative-options).
 */

export interface Option<T extends string> {
  value: T;
  label: string;
}

export const LAYOUT_OPTIONS: Option<SlideLayout>[] = [
  { value: 'title', label: 'Title' },
  { value: 'bullets', label: 'Bullets' },
  { value: 'steps', label: 'Steps' },
  { value: 'two_column', label: 'Two column' },
  { value: 'table', label: 'Table' },
  { value: 'callout', label: 'Callout' },
  { value: 'cards', label: 'Cards' },
  { value: 'key_point', label: 'Key point' },
  { value: 'quiz', label: 'Quiz' },
];

export const COMPONENT_OPTIONS: Option<LessonComponent>[] = [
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

export const DIAGRAM_OPTIONS: Option<DiagramKind>[] = [
  { value: 'bar_chart', label: 'Bar chart' },
  { value: 'line_chart', label: 'Line chart' },
  { value: 'equation', label: 'Equations' },
  { value: 'flow', label: 'Flow' },
  { value: 'function_plot', label: 'Function plot' },
  { value: 'code', label: 'Code' },
];

export function toggled<T>(items: readonly T[], item: T, on: boolean): T[] {
  const without = items.filter((x) => x !== item);
  return on ? [...without, item] : without;
}

function checked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}

let nextId = 0;

const STYLES = `
  .group {
    margin-bottom: var(--space-8);
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font: 600 14px/1.5 var(--font-sans);
  }
  .hint {
    margin: 2px 0 var(--space-4);
    font: 400 12px/1.4 var(--font-sans);
    color: var(--color-text-secondary);
  }
  .stack {
    display: grid;
    gap: var(--space-3);
  }
  .checks {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4) var(--space-6);
  }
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
    flex-shrink: 0;
  }
  .check--described {
    align-items: flex-start;
  }
  .check small {
    display: block;
    font: 400 12px/1.4 var(--font-sans);
    color: var(--color-text-secondary);
  }
  .footnote {
    margin-top: var(--space-3);
    font: 400 12px/1.4 var(--font-sans);
    color: var(--color-text-secondary);
  }
  .nested {
    display: grid;
    gap: var(--space-4);
    margin: var(--space-4) 0 0 var(--space-8);
  }
  .nested .group {
    margin-bottom: 0;
  }
  .nested h3 {
    margin-bottom: var(--space-2);
    font: 600 12px/1.4 var(--font-sans);
    color: var(--color-text-secondary);
  }
  @media (max-width: 640px) {
    .checks {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .nested {
      margin-left: 0;
    }
  }
`;

/** "Layouts the AI may use" of slides and creative slides. At least one stays ticked. */
@Component({
  selector: 'ss-layout-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="group">
      <legend>Layouts the AI may use</legend>
      <p class="hint">Untick a layout to never use it. Fewer layouts give a more uniform deck.</p>
      <div class="checks">
        @for (layout of layouts; track layout.value) {
          <label class="check">
            <input
              type="checkbox"
              [checked]="value().includes(layout.value)"
              [disabled]="value().length === 1 && value().includes(layout.value)"
              (change)="changed.emit(toggle(layout.value, $event))"
            />
            {{ layout.label }}
          </label>
        }
      </div>
    </fieldset>
  `,
  styles: STYLES,
})
export class LayoutOptions {
  readonly value = input.required<SlideLayout[]>();
  readonly changed = output<SlideLayout[]>();
  protected readonly layouts = LAYOUT_OPTIONS;

  protected toggle(layout: SlideLayout, event: Event): SlideLayout[] {
    return toggled(this.value(), layout, checked(event));
  }
}

export interface LessonComponentSettings {
  components: LessonComponent[];
  ai_explanations: boolean;
}

/** "Components the AI may use" and "AI written text" of an interactive lecture. */
@Component({
  selector: 'ss-lesson-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="group">
      <legend>Components the AI may use</legend>
      <p class="hint">Ticking allows a component. The AI still picks what fits each part.</p>
      <div class="checks">
        @for (component of components; track component.value) {
          <label class="check">
            <input
              type="checkbox"
              [checked]="value().components.includes(component.value)"
              [disabled]="
                value().components.length === 1 && value().components.includes(component.value)
              "
              (change)="toggle(component.value, $event)"
            />
            {{ component.label }}
          </label>
        }
      </div>
      <p class="footnote">
        A quiz adds new questions. They are labelled "AI added" and wait for your approval.
      </p>
    </fieldset>
    <fieldset class="group">
      <legend>AI written text</legend>
      <label class="check check--described">
        <input
          type="checkbox"
          [checked]="value().ai_explanations"
          (change)="changed.emit({ ai_explanations: checked($event) })"
        />
        <span>
          Allow AI written explanations
          <small
            >Flip card definitions and short notes. Labelled "AI added" on the page and listed for
            your approval.</small
          >
        </span>
      </label>
    </fieldset>
  `,
  styles: STYLES,
})
export class LessonOptions {
  readonly value = input.required<LessonComponentSettings>();
  readonly changed = output<Partial<LessonComponentSettings>>();
  protected readonly components = COMPONENT_OPTIONS;
  protected readonly checked = checked;

  protected toggle(component: LessonComponent, event: Event): void {
    this.changed.emit({ components: toggled(this.value().components, component, checked(event)) });
  }
}

export interface FigureSettings {
  figure_mode: FigureMode;
  diagram_kinds?: DiagramKind[];
  unverified?: 'keep_original' | 'show_with_warning';
  show_original_button?: boolean;
}

/**
 * "Figures": keep them as pictures or rebuild them as diagrams. An interactive lecture (`lesson`)
 * also chooses the diagram types, what happens to pictures with no text to check, and the Show
 * original button.
 */
@Component({
  selector: 'ss-figure-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard],
  template: `
    <fieldset class="group">
      <legend>Figures</legend>
      <p class="hint">Pictures, charts and diagrams from your slides.</p>
      <div class="stack">
        <ss-choice-card
          [name]="name + '-mode'"
          value="keep"
          title="Keep them as pictures"
          description="They look exactly as on your slides. No extra cost."
          [checked]="value().figure_mode === 'keep'"
          (picked)="changed.emit({ figure_mode: 'keep' })"
        />
        <ss-choice-card
          [name]="name + '-mode'"
          value="rebuild"
          title="Rebuild them as diagrams"
          description="Charts, equations and flows are drawn again in your colours. One extra model call per figure."
          [checked]="value().figure_mode === 'rebuild'"
          (picked)="changed.emit({ figure_mode: 'rebuild' })"
        />
      </div>
      @if (lesson() && value().figure_mode === 'rebuild') {
        <div class="nested">
          <fieldset class="group">
            <legend class="sr-only">Diagram types to rebuild</legend>
            <h3 aria-hidden="true">Diagram types to rebuild</h3>
            <div class="checks">
              @for (kind of diagrams; track kind.value) {
                <label class="check">
                  <input
                    type="checkbox"
                    [checked]="(value().diagram_kinds ?? []).includes(kind.value)"
                    (change)="toggle(kind.value, $event)"
                  />
                  {{ kind.label }}
                </label>
              }
            </div>
          </fieldset>
          <fieldset class="group">
            <legend class="sr-only">Pictures with no text inside cannot be checked</legend>
            <h3 aria-hidden="true">Pictures with no text inside cannot be checked</h3>
            <div class="stack">
              <ss-choice-card
                [name]="name + '-unverified'"
                value="keep_original"
                title="Keep the original picture"
                description="Safest. Nothing unchecked reaches the page."
                [checked]="value().unverified === 'keep_original'"
                (picked)="changed.emit({ unverified: 'keep_original' })"
              />
              <ss-choice-card
                [name]="name + '-unverified'"
                value="show_with_warning"
                title="Show the diagram with a warning"
                description="You compare it with the original in the editor."
                [checked]="value().unverified === 'show_with_warning'"
                (picked)="changed.emit({ unverified: 'show_with_warning' })"
              />
            </div>
          </fieldset>
          <label class="check check--described">
            <input
              type="checkbox"
              [checked]="value().show_original_button"
              (change)="changed.emit({ show_original_button: checked($event) })"
            />
            <span>
              Show original button on the page
              <small>Students can compare each diagram with the picture from the slide.</small>
            </span>
          </label>
        </div>
      }
    </fieldset>
  `,
  styles: STYLES,
})
export class FigureOptions {
  readonly value = input.required<FigureSettings>();
  /** An interactive lecture, which also sets how its diagrams are rebuilt. */
  readonly lesson = input(false);
  readonly changed = output<Partial<FigureSettings>>();
  protected readonly name = `figures-${nextId++}`;
  protected readonly diagrams = DIAGRAM_OPTIONS;
  protected readonly checked = checked;

  protected toggle(kind: DiagramKind, event: Event): void {
    this.changed.emit({
      diagram_kinds: toggled(this.value().diagram_kinds ?? [], kind, checked(event)),
    });
  }
}
