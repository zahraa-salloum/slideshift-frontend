import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { CourseFont } from '../../../core/models/course.model';
import { Icon } from '../icon/icon';

export interface FontOption {
  name: CourseFont;
  /** What it is good for, in a few words. */
  note: string;
}

/** Every font a course or project can choose, in the order shown (row 227). */
export const FONT_OPTIONS: FontOption[] = [
  { name: 'Inter', note: 'Clean and modern' },
  { name: 'Plus Jakarta Sans', note: 'Friendly and modern' },
  { name: 'Source Serif 4', note: 'Classic serif' },
  { name: 'Atkinson Hyperlegible', note: 'Easiest to read: I l 1 and O 0 stay apart' },
  { name: 'Source Sans 3', note: 'Calm and neutral' },
  { name: 'Lexend', note: 'Made for easy reading' },
  { name: 'Merriweather', note: 'Sturdy book serif' },
  { name: 'Nunito', note: 'Rounded and warm' },
  { name: 'IBM Plex Sans', note: 'Technical, engineering look' },
  { name: 'Calibri', note: 'Classic Microsoft Office default' },
  { name: 'Arial', note: 'Universal clean PowerPoint sans' },
  { name: 'Aptos', note: 'Modern Microsoft Office default' },
  { name: 'Times New Roman', note: 'Traditional academic serif' },
  { name: 'Cambria', note: 'Classic academic serif for math' },
  { name: 'Georgia', note: 'Warm, screen-friendly serif' },
  { name: 'Verdana', note: 'Wide, high-legibility sans' },
  { name: 'Tahoma', note: 'Compact, crisp sans' },
  { name: 'Trebuchet MS', note: 'Humanist presentation sans' },
];

let nextId = 0;

/**
 * The font choice as one row of cards, moved with arrows like the template carousel. Each card is
 * written in its own font (styles/lecture-fonts.css), and the chosen one stays in view.
 */
@Component({
  selector: 'ss-font-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="frame">
      <button
        type="button"
        class="arrow"
        aria-label="Earlier fonts"
        [disabled]="atStart()"
        (click)="move(-1)"
      >
        <ss-icon name="chevron-left" [size]="20" />
      </button>
      <div #track class="track" role="radiogroup" [attr.aria-label]="label()" (scroll)="measure()">
        @for (font of fonts; track font.name) {
          <label class="card" [class.card--on]="value() === font.name">
            <input
              type="radio"
              class="sr-only"
              [name]="name"
              [value]="font.name"
              [checked]="value() === font.name"
              (change)="picked.emit(font.name)"
            />
            <span class="sample" [style.font-family]="family(font.name)" aria-hidden="true"
              >Aa</span
            >
            <span class="line" [style.font-family]="family(font.name)" aria-hidden="true"
              >Packets arrive in order</span
            >
            <span class="name">{{ font.name }}</span>
            <span class="note">{{ font.note }}</span>
          </label>
        }
      </div>
      <button
        type="button"
        class="arrow"
        aria-label="More fonts"
        [disabled]="atEnd()"
        (click)="move(1)"
      >
        <ss-icon name="chevron-right" [size]="20" />
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      max-width: 100%;
    }
    .frame {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-width: 0;
      max-width: 100%;
    }
    .track {
      flex: 1;
      min-width: 0;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: calc((100% - 3 * var(--space-3)) / 4);
      gap: var(--space-3);
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-padding-inline: 3px;
      scrollbar-width: none;
      padding: 3px;
    }
    .track::-webkit-scrollbar {
      display: none;
    }
    .arrow {
      flex: none;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 1px solid var(--color-border);
      border-radius: 50%;
      background: var(--color-surface);
      color: var(--color-brand-primary);
      cursor: pointer;
    }
    .arrow:disabled {
      color: var(--color-disabled-text);
      cursor: default;
    }
    .arrow:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .card {
      /* Holds its hidden radio, so choosing a card never scrolls the page sideways (row 206). */
      position: relative;
      display: grid;
      align-content: start;
      gap: var(--space-1);
      min-width: 0;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      scroll-snap-align: start;
      cursor: pointer;
    }
    .card:hover {
      border-color: var(--color-brand-secondary);
    }
    .card--on,
    .card--on:hover {
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-3) - 1px) calc(var(--space-4) - 1px);
      background: var(--color-info-tint);
    }
    .card:has(:focus-visible) {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .sample {
      font-size: 32px;
      font-weight: 700;
      line-height: 1.1;
    }
    .line {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font-size: 14px;
    }
    .name {
      margin-top: var(--space-1);
      font: 600 12px/1.4 var(--font-sans);
    }
    .note {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    @media (max-width: 1200px) {
      .track {
        grid-auto-columns: calc((100% - 2 * var(--space-3)) / 3);
      }
    }
    @media (max-width: 640px) {
      .track {
        grid-auto-columns: calc((100% - var(--space-3)) / 2);
      }
    }
  `,
})
export class FontPicker {
  readonly value = input.required<CourseFont>();
  readonly label = input('Font');
  readonly picked = output<CourseFont>();

  protected readonly fonts = FONT_OPTIONS;
  protected readonly name = `font-${nextId++}`;
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // The chosen font is always in view, also when the row first appears.
    effect(() => {
      const font = this.value();
      untracked(() => afterNextRender(() => this.reveal(font), { injector: this.injector }));
    });
    afterNextRender(() => {
      const track = this.track()?.nativeElement;
      if (!track || typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(track);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected family(name: CourseFont): string {
    const serif =
      name === 'Source Serif 4' ||
      name === 'Merriweather' ||
      name === 'Times New Roman' ||
      name === 'Cambria' ||
      name === 'Georgia';
    return `'${name}', ${serif ? 'serif' : 'sans-serif'}`;
  }

  protected move(step: number): void {
    const track = this.track()?.nativeElement;
    const card = track?.querySelector<HTMLElement>('.card');
    if (!track || !card) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: step * (card.offsetWidth + gap), behavior: 'smooth' });
    setTimeout(() => this.measure(), 450);
  }

  protected measure(): void {
    const track = this.track()?.nativeElement;
    if (!track) return;
    this.atStart.set(track.scrollLeft <= 4);
    this.atEnd.set(track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }

  private reveal(font: CourseFont): void {
    const track = this.track()?.nativeElement;
    const index = this.fonts.findIndex((f) => f.name === font);
    const card = track?.querySelectorAll<HTMLElement>('.card')[index];
    if (!track || !card) return;
    const left =
      card.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    if (left < track.scrollLeft || left + card.offsetWidth > track.scrollLeft + track.clientWidth) {
      track.scrollTo({ left: left - (track.clientWidth - card.offsetWidth) / 2 });
    }
    this.measure();
  }
}
