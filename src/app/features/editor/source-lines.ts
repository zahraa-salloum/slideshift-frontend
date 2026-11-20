import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { SourceLine } from '../../core/models/editor.model';
import { Icon } from '../../shared/ui/icon/icon';
import { slidesText } from './editor-page';

/**
 * Figma "Editor · Creative": in place of the original slide, the lines of the old slides this new
 * slide was written from, each marked with where it is now: on this slide, on another, or left out.
 */
@Component({
  selector: 'ss-source-lines',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <h3 class="label">
      From your {{ slidesText(slides()) || 'slides' }} · the text this slide was written from
    </h3>
    <div class="box">
      @for (group of groups(); track group.slide) {
        <p class="old">Slide {{ group.slide }}</p>
        <ul role="list">
          @for (line of group.lines; track line.id) {
            <li [class.left]="line.where === null">
              <ss-icon
                [name]="line.where === null ? 'alert' : 'check-circle'"
                [size]="16"
                [class]="line.where === null ? 'mark mark--left' : 'mark'"
              />
              <span class="text">{{ line.text }}</span>
              @if (line.where === number()) {
                <span class="where">On this slide</span>
              } @else if (line.where !== null) {
                <button type="button" class="where where--link" (click)="goTo.emit(line.where)">
                  On slide {{ line.where }}
                </button>
              } @else if (line.open) {
                <button type="button" class="where where--add" (click)="add.emit(line.id)">
                  Add here
                </button>
              } @else {
                <span class="where where--left">Left out</span>
              }
            </li>
          }
        </ul>
      } @empty {
        <p class="none">This slide has no text from your slides.</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .label {
      margin-bottom: var(--space-2);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .box {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      max-height: 360px;
      overflow: auto;
    }
    /* Beside the new slide, the card is as tall as the slide and scrolls inside: its own text
       never makes the row taller (row 250). The same width as .compare in editor-page.css. */
    @container (min-width: 760px) {
      :host {
        align-self: stretch;
        display: flex;
        flex-direction: column;
      }
      .box {
        flex: 1 1 0;
        min-height: 160px;
        max-height: none;
        align-content: start;
        contain: size;
      }
    }
    .old {
      margin-top: var(--space-2);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      font: 400 14px/1.4 var(--font-sans);
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .mark {
      flex: none;
      color: var(--color-success);
    }
    .mark--left,
    .left .text {
      color: var(--color-warning);
    }
    .where {
      flex: none;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .where--link,
    .where--add {
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-brand-primary);
      font-weight: 600;
      cursor: pointer;
    }
    .where--left {
      color: var(--color-warning);
    }
    .none {
      color: var(--color-text-secondary);
    }
  `,
})
export class SourceLines {
  readonly lines = input<SourceLine[]>([]);
  /** The old slides this new slide was written from. */
  readonly slides = input<number[]>([]);
  /** The new slide shown. */
  readonly number = input(0);
  readonly add = output<string>();
  readonly goTo = output<number>();

  protected readonly slidesText = slidesText;
  protected readonly groups = computed(() => {
    const out: { slide: number; lines: SourceLine[] }[] = [];
    for (const line of this.lines()) {
      const last = out[out.length - 1];
      if (last && last.slide === line.slide) last.lines.push(line);
      else out.push({ slide: line.slide, lines: [line] });
    }
    return out;
  });
}
