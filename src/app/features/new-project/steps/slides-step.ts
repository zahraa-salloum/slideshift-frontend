import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { WizardApi } from '../../../core/data/wizard.api';
import { Alert } from '../../../shared/ui/alert/alert';
import { WizardStore } from '../wizard.store';
import { ChaptersStep } from './chapters-step';

/** Step 3: which slides become part of the project. */
@Component({
  selector: 'ss-slides-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, ChaptersStep],
  template: `
    @if (store.mode() === 'video') {
      <ss-chapters-step />
    } @else {
      <div class="intro">
        <h1 class="text-h1">Choose the slides</h1>
        <p>Only the slides you choose are turned into the {{ target() }}.</p>
      </div>

      @if (store.deck(); as deck) {
        @if (store.pptxInPdfMode()) {
          <ss-alert tone="error" class="warnings">
            PDF to slides needs a PDF. A PowerPoint slide stays one slide: go back and choose
            Slides, or upload a PDF.
          </ss-alert>
        }
        @if (deck.warnings.length) {
          <ss-alert tone="warning" class="warnings">
            <strong
              >{{ deck.warnings.length }} {{ deck.warnings.length === 1 ? 'thing' : 'things' }} we
              found while reading the deck</strong
            >
            <ul>
              @for (warning of deck.warnings; track $index) {
                <li>{{ warning }}</li>
              }
            </ul>
          </ss-alert>
        }

        <div class="bar">
          <p class="count" aria-live="polite">
            {{ store.selectedCount() }} of {{ deck.slide_count }}
            {{ deck.kind === 'pdf' ? 'pages' : 'slides' }} selected
            @if (store.expectedSlides() !== store.selectedCount()) {
              · about {{ store.expectedSlides() }} slides: full pages are split
            }
          </p>
          <div class="actions">
            <button type="button" class="link" (click)="store.selectAll(true)">Select all</button>
            <button type="button" class="link" (click)="store.selectAll(false)">Clear</button>
          </div>
        </div>

        <ul class="grid" role="list">
          @for (slide of deck.slides; track slide.number) {
            <li>
              <label class="slide" [class.slide--off]="!store.selected().has(slide.number)">
                <span
                  class="thumb"
                  [class.thumb--picture]="pictureOf(slide.number)"
                  [style.aspect-ratio]="shape()"
                >
                  @if (pictureOf(slide.number); as src) {
                    <img
                      [src]="src"
                      [alt]="'Slide ' + slide.number + ': ' + slide.title"
                      loading="lazy"
                      decoding="async"
                      (load)="measure($event)"
                      (error)="noPicture(slide.number)"
                    />
                  } @else {
                    <span class="thumb__title">{{ slide.title }}</span>
                    <i></i><i></i><i class="short"></i>
                  }
                </span>
                <span class="pick">
                  <input
                    type="checkbox"
                    [checked]="store.selected().has(slide.number)"
                    (change)="toggle(slide.number, $event)"
                  />
                  Slide {{ slide.number }}
                  @if (!slide.has_text) {
                    <span class="tag">no text</span>
                  }
                </span>
              </label>
            </li>
          }
        </ul>
      }
    }
  `,
  styleUrls: ['./step.css'],
  styles: `
    .warnings {
      margin-bottom: var(--space-8);
    }
    .warnings ul {
      margin: var(--space-2) 0 0;
      padding-left: var(--space-4);
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-4);
    }
    .count {
      font: 600 14px/1.4 var(--font-sans);
    }
    .actions {
      display: flex;
      gap: var(--space-6);
    }
    .link {
      border: 0;
      background: none;
      color: var(--color-brand-primary);
      font: 600 12px/1.4 var(--font-sans);
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: var(--space-6);
      margin: 0;
    }
    .slide {
      display: grid;
      gap: var(--space-2);
      cursor: pointer;
    }
    .thumb {
      display: grid;
      align-content: start;
      gap: var(--space-2);
      aspect-ratio: 16 / 9;
      padding: var(--space-3);
      border: 2px solid var(--color-brand-primary);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      overflow: hidden;
    }
    .slide--off .thumb {
      border: 1px solid var(--color-border);
      padding: calc(var(--space-3) + 1px);
      opacity: 0.55;
    }
    .slide:has(:focus-visible) .thumb {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    /* The real slide. A slide that is not 16:9 sits in the middle of the frame. */
    .thumb--picture,
    .slide--off .thumb--picture {
      position: relative;
      padding: 0;
      background: var(--color-hover);
    }
    /* Pinned to the frame, so the whole slide shows; the frame takes the slides' shape. */
    .thumb img {
      position: absolute;
      inset: 0;
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .thumb__title {
      font: 600 12px/1.3 var(--font-sans);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .thumb i {
      display: block;
      height: 3px;
      width: 85%;
      border-radius: 2px;
      background: var(--color-border);
    }
    .thumb i.short {
      width: 60%;
    }
    .pick {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font: 400 12px/1.4 var(--font-sans);
    }
    .pick input {
      width: 16px;
      height: 16px;
      margin: 0;
      accent-color: var(--color-brand-primary);
    }
    .pick input:focus-visible {
      outline: none;
    }
    .tag {
      padding: 0 var(--space-1);
      border-radius: var(--radius-sm);
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
  `,
})
export class SlidesStep {
  protected readonly store = inject(WizardStore);
  private readonly api = inject(WizardApi);

  /** From the upload, or asked for again (the saved draft never keeps it). */
  private readonly token = signal(this.store.deck()?.picture_token ?? '');
  /** Slides with no picture (a PowerPoint read without PowerPoint): the outline is shown. */
  private readonly missing = signal(new Set<number>());

  constructor() {
    const deck = this.store.deck();
    if (deck && !deck.picture_token) {
      this.api.deck(deck.id).subscribe({
        next: (fresh) => this.token.set(fresh.picture_token ?? ''),
        error: () => undefined, // the outlines stay; choosing slides still works
      });
    }
  }

  protected pictureOf(slide: number): string {
    const deck = this.store.deck();
    const token = this.token();
    if (!deck || !token || this.missing().has(slide)) return '';
    return this.api.slidePictureUrl(deck.id, slide, token);
  }

  /** The frame's shape: 16:9 until the first picture tells the deck's real shape (4:3...). */
  protected readonly shape = signal('16 / 9');
  private measured = false;

  protected measure(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (this.measured || !img.naturalWidth || !img.naturalHeight) return;
    this.measured = true;
    this.shape.set(`${img.naturalWidth} / ${img.naturalHeight}`);
  }

  protected noPicture(slide: number): void {
    this.missing.update((set) => new Set(set).add(slide));
  }
  protected readonly target = computed(() => (this.store.slideBased() ? 'new slides' : 'lecture'));

  protected toggle(number: number, event: Event): void {
    this.store.toggleSlide(number, (event.target as HTMLInputElement).checked);
  }
}
