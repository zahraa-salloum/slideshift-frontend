import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { Alert } from '../../../shared/ui/alert/alert';
import { WizardStore } from '../wizard.store';

/** Step 3: which slides become part of the project. */
@Component({
  selector: 'ss-slides-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert],
  template: `
    <div class="intro">
      <h1 class="text-h1">Choose the slides</h1>
      <p>Only the slides you choose are turned into the {{ target() }}.</p>
    </div>

    @if (store.deck(); as deck) {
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
          {{ store.selectedCount() }} of {{ deck.slide_count }} slides selected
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
              <span class="thumb">
                <span class="thumb__title">{{ slide.title }}</span>
                <i></i><i></i><i class="short"></i>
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
    .slide:focus-within .thumb {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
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
  protected readonly target = computed(() =>
    this.store.mode() === 'slides' ? 'new slides' : 'lecture',
  );

  protected toggle(number: number, event: Event): void {
    this.store.toggleSlide(number, (event.target as HTMLInputElement).checked);
  }
}
