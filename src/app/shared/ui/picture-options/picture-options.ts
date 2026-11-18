import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { PictureKind, PictureSettings, PictureStyle } from '../../../core/models/course.model';
import { ChoiceCard } from '../choice-card/choice-card';
import { Icon } from '../icon/icon';

let nextId = 0;

/**
 * Figma "AI picture options": keep the photos and drawings of the slides, or have the image model
 * make them again. Charts and diagrams are set under Figures, never here. Used by the wizard
 * (Slides and Interactive lecture).
 */
@Component({
  selector: 'ss-picture-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard, Icon],
  template: `
    <fieldset class="group">
      <legend>Pictures</legend>
      <p class="hint">
        Photos, drawings and clip art from your slides. Charts and diagrams are set under Figures.
      </p>
      <div class="stack">
        <ss-choice-card
          [name]="name"
          value="keep"
          title="Keep them as they are"
          description="They look exactly as on your slides. No extra cost."
          [checked]="value().mode === 'keep'"
          (picked)="set({ mode: 'keep' })"
        />
        <ss-choice-card
          [name]="name"
          value="replace"
          title="Replace them with AI pictures"
          description="Made again by AI in your look. One image model call per picture. You approve each one."
          [checked]="value().mode === 'replace'"
          (picked)="set({ mode: 'replace' })"
        />
      </div>

      @if (value().mode === 'replace') {
        <div class="box">
          <fieldset class="inner">
            <legend>Which pictures</legend>
            <p class="hint">
              The AI makes a new picture for these. Charts and diagrams are set under Figures.
            </p>
            @for (kind of kinds; track kind.value) {
              <label class="check">
                <input
                  type="checkbox"
                  [checked]="value().kinds.includes(kind.value)"
                  [disabled]="value().kinds.length === 1 && value().kinds.includes(kind.value)"
                  (change)="toggle(kind.value, $event)"
                />
                <span>
                  {{ kind.label }}
                  <small>{{ kind.text }}</small>
                </span>
              </label>
            }
          </fieldset>

          <fieldset class="inner">
            <legend>Picture style</legend>
            <div class="segmented" role="group" aria-label="Picture style">
              @for (style of styles; track style.value) {
                <button
                  type="button"
                  class="segment"
                  [class.segment--on]="value().style === style.value"
                  [attr.aria-pressed]="value().style === style.value"
                  (click)="set({ style: style.value })"
                >
                  {{ style.label }}
                </button>
              }
            </div>
          </fieldset>

          <fieldset class="inner">
            <legend>Approval</legend>
            <label class="check">
              <input
                type="checkbox"
                [checked]="value().approval"
                (change)="set({ approval: checked($event) })"
              />
              <span>
                Ask me before using each AI picture
                <small
                  >They wait in the editor until you approve them. Until then the original is
                  used.</small
                >
              </span>
            </label>
            <label class="check">
              <input
                type="checkbox"
                [checked]="value().remove_background"
                (change)="set({ remove_background: checked($event) })"
              />
              <span>
                Remove the background of each AI picture
                <small
                  >Pictures are made on white and the white is taken off. The picture as made is
                  kept, so you can restore it in the editor.</small
                >
              </span>
            </label>
          </fieldset>

          @if (note()) {
            <p class="note"><ss-icon name="sparkle" [size]="16" /> {{ note() }}</p>
          }
        </div>
      }
    </fieldset>
  `,
  styles: `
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
    .box {
      display: grid;
      gap: var(--space-6);
      margin-top: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .inner {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      border: 0;
    }
    .inner legend {
      margin-bottom: var(--space-1);
    }
    .inner .hint {
      margin: 0;
    }
    .check {
      display: flex;
      align-items: flex-start;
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
    .check small {
      display: block;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .segmented {
      justify-self: start;
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-hover);
      font: 400 12px/1.4 var(--font-sans);
    }
  `,
})
export class PictureOptions {
  readonly value = input.required<PictureSettings>();
  /** One line under the options, such as how many pictures and what they cost. */
  readonly note = input('');
  readonly changed = output<PictureSettings>();

  protected readonly name = `pictures-${nextId++}`;
  protected readonly kinds: { value: PictureKind; label: string; text: string }[] = [
    { value: 'photo', label: 'Photos', text: 'People, places and objects.' },
    {
      value: 'drawing',
      label: 'Drawings and illustrations',
      text: 'Clip art, icons and hand drawn pictures.',
    },
  ];
  protected readonly styles: { value: PictureStyle; label: string }[] = [
    { value: 'match', label: 'Match my look' },
    { value: 'flat', label: 'Flat illustration' },
    { value: 'photo', label: 'Realistic photo' },
  ];

  protected set(change: Partial<PictureSettings>): void {
    this.changed.emit({ ...this.value(), ...change });
  }

  protected toggle(kind: PictureKind, event: Event): void {
    const without = this.value().kinds.filter((k) => k !== kind);
    this.set({ kinds: this.checked(event) ? [...without, kind] : without });
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
