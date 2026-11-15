import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';

export interface PreviewDialogData {
  title: string;
  lesson: boolean;
  pages: { url: string; label: string }[];
}

/** Figma "Editor · Preview": every slide in order, or the whole lecture, as students see it. */
@Component({
  selector: 'ss-preview-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconButton, PageFrame],
  template: `
    <header class="head">
      <h2 class="text-h2">Preview · {{ data.title }}</h2>
      <button ssIconButton icon="close" label="Close the preview" (click)="ref.close()"></button>
    </header>
    <div class="body">
      @for (page of data.pages; track page.url) {
        <section class="page" [class.page--lesson]="data.lesson">
          @if (!data.lesson) {
            <p class="label">{{ page.label }}</p>
          }
          <ss-page-frame [src]="page.url" [label]="page.label" [width]="1280" [height]="720" />
        </section>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100vw;
      height: 100dvh;
      background: var(--color-page-background);
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: var(--topbar-height);
      padding: 0 var(--space-6);
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface);
    }
    .body {
      flex: 1;
      overflow-y: auto;
      padding: var(--space-8) var(--space-6);
    }
    .page {
      max-width: 1000px;
      margin: 0 auto var(--space-8);
    }
    /* The lecture is shown at a common laptop window size, 1280 by 720, scaled down in that
       shape until all of it fits under the bar, so the Previous and Next buttons show without
       scrolling the dialog. */
    .page--lesson {
      max-width: min(
        1280px,
        calc((100dvh - var(--topbar-height) - 2 * var(--space-8)) * 1280 / 720)
      );
      margin-bottom: 0;
    }
    .label {
      margin-bottom: var(--space-2);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    ss-page-frame {
      box-shadow: var(--shadow-popover);
    }
  `,
})
export class PreviewDialog {
  protected readonly data = inject<PreviewDialogData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);
}
