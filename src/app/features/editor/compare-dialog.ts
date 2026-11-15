import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

import { Button } from '../../shared/ui/button/button';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';

export interface CompareDialogData {
  number: number;
  slides: { number: number; url: string }[];
  screenUrl: string;
  note: string;
}

/** Figma "Editor · Lesson · Compare overlay": a screen next to the slides it came from. */
@Component({
  selector: 'ss-compare-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, PageFrame],
  template: `
    <header class="head">
      <div>
        <h2 class="text-h1">Compare screen {{ data.number }} with its slides</h2>
        <p>
          Every word on the screen should come from these slides, unless it is labelled AI added.
        </p>
      </div>
      <button ssButton variant="ghost" size="sm" type="button" (click)="ref.close()">Close</button>
    </header>
    <div class="body">
      <section>
        @if (data.slides.length) {
          <h3 class="label">
            Original · {{ data.slides.length === 1 ? 'slide' : 'slides' }}
            {{ slideList() }}
          </h3>
          @for (slide of data.slides; track slide.number; let first = $first) {
            <img
              [src]="slide.url"
              [alt]="'Original slide ' + slide.number"
              width="1280"
              height="720"
              (load)="first && measure($event)"
            />
          }
        } @else {
          <h3 class="label">Original</h3>
          <p class="none">
            This screen does not come from a slide. The AI wrote it (a quiz, for example), so all of
            its text is AI written and waits for your approval.
          </p>
        }
      </section>
      <section>
        <h3 class="label label--brand">Screen {{ data.number }} in the lecture</h3>
        <div class="screen">
          <ss-page-frame
            [src]="data.screenUrl"
            [label]="'Screen ' + data.number"
            [width]="screenWidth"
            [height]="height()"
          />
        </div>
      </section>
    </div>
    @if (data.note) {
      <p class="note">{{ data.note }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: min(1120px, calc(100vw - 32px));
      max-height: calc(100dvh - 64px);
      border-radius: var(--radius-xl);
      background: var(--color-surface);
      box-shadow: var(--shadow-popover);
      overflow: hidden;
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: var(--space-4);
      padding: var(--space-6);
      border-bottom: 1px solid var(--color-border);
    }
    .head p {
      color: var(--color-text-secondary);
    }
    .body {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-6);
      padding: var(--space-6);
      overflow-y: auto;
    }
    .label {
      margin-bottom: var(--space-3);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .label--brand {
      color: var(--color-brand-primary);
    }
    img {
      width: 100%;
      height: auto;
      margin-bottom: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-brand-white);
    }
    .none {
      padding: var(--space-4);
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-md);
      color: var(--color-text-secondary);
    }
    /* The screen is drawn in the shape of the first slide, with the same border, so the two are
       one size side by side, whether the deck is 4:3 or 16:9. */
    .screen {
      border: 1px solid var(--color-brand-primary);
      border-radius: var(--radius-md);
      overflow: hidden;
    }
    .note {
      padding: var(--space-4) var(--space-6);
      background: var(--color-hover);
      font: 400 12px/1.4 var(--font-sans);
    }
    @media (max-width: 800px) {
      .body {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CompareDialog {
  protected readonly data = inject<CompareDialogData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);

  /** The width the screen is drawn at before it is scaled down, large enough to read. */
  protected readonly screenWidth = 960;
  /** Its height, in the shape of the first slide once that picture loads. */
  protected readonly height = signal(540);

  protected measure(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.naturalWidth && img.naturalHeight) {
      this.height.set(Math.round((this.screenWidth * img.naturalHeight) / img.naturalWidth));
    }
  }

  protected slideList(): string {
    const numbers = this.data.slides.map((s) => s.number);
    return numbers.length > 1
      ? `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
      : String(numbers[0] ?? '');
  }
}
