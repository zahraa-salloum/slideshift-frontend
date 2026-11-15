import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The look of a screen sketch: a heading bar, then lines, boxes, a grid or a big figure. */
export type SketchLook = 'lines' | 'boxes' | 'grid' | 'figure' | 'title';

/** The sketch that fits a lecture component, such as "flip_cards" or "table". */
export function sketchOf(kind: string): SketchLook {
  if (['cards', 'flip_cards', 'compare', 'tabs'].includes(kind)) return 'boxes';
  if (kind === 'table') return 'grid';
  if (kind === 'figure') return 'figure';
  if (kind === 'title') return 'title';
  return 'lines';
}

/**
 * A small drawing of a lecture screen, for lists where a slide would show its picture.
 * A screen of a lecture has no picture of its own, so its kind is drawn instead.
 */
@Component({
  selector: 'ss-screen-sketch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class]': "'sketch--' + look()" },
  template: `<i></i><i></i><i></i>`,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 1fr 1fr;
      align-content: start;
      gap: 3px;
      height: 100%;
      padding: 5px 6px;
    }
    i {
      grid-column: span 2;
      height: 3px;
      border-radius: 1px;
      background: var(--color-border);
    }
    i:first-child {
      width: 60%;
      background: var(--color-brand-primary);
    }
    :host(.sketch--boxes) i + i {
      grid-column: span 1;
      height: 12px;
    }
    :host(.sketch--grid) i + i {
      height: 6px;
      border: 1px solid var(--color-border);
      background: none;
    }
    :host(.sketch--figure) i:nth-child(2) {
      height: 13px;
    }
    :host(.sketch--title) {
      align-content: center;
      background: var(--color-brand-primary);
    }
    :host(.sketch--title) i {
      background: var(--color-surface);
    }
    :host(.sketch--title) i:last-child {
      display: none;
    }
  `,
})
export class ScreenSketch {
  /** The lecture component shown on the screen, or "title" for the title screen. */
  readonly kind = input.required<string>();
  protected readonly look = computed(() => sketchOf(this.kind()));
}
