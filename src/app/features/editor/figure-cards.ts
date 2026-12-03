import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import {
  FIGURE_KIND_LABEL,
  Figure,
  FigurePlace,
  FigureSize,
  FigureStatus,
} from '../../core/models/editor.model';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { IconName } from '../../shared/ui/icon/icons';

const STATUS: Record<FigureStatus, { label: string; tone: 'ok' | 'warn' | 'plain'; text: string }> =
  {
    picture: { label: 'Picture', tone: 'plain', text: 'The picture from your slide, as it is.' },
    verified: {
      label: 'Verified',
      tone: 'ok',
      text: 'Rebuilt as a diagram. Every label and number was found in the original.',
    },
    unverified: {
      label: 'Unverified',
      tone: 'warn',
      text: 'No text inside this picture, so the diagram can not be checked. Compare it with the original, then press Looks right.',
    },
    checked: {
      label: 'Checked by you',
      tone: 'ok',
      text: 'You compared this diagram with the original and said it is right.',
    },
    edited: {
      label: 'Numbers edited',
      tone: 'ok',
      text: 'You changed the numbers, so the page says the numbers are yours.',
    },
    ai_image: {
      label: 'AI picture',
      tone: 'plain',
      text: 'You chose this picture from the image model. The slide says it is AI generated.',
    },
    waiting: {
      label: 'Waiting',
      tone: 'warn',
      text: 'Made by AI in your look. Check that it shows the same thing as the original before you approve it.',
    },
    fallback: {
      label: 'Not rebuilt',
      tone: 'warn',
      text: 'The diagram could not be made, so the slide shows your original picture. Look at it, then press Looks right.',
    },
  };

/** Creative slides: the place for an AI picture, which has no picture of its own. */
const SLOT: Partial<
  Record<FigureStatus, { label: string; tone: 'ok' | 'warn' | 'plain'; text: string }>
> = {
  picture: { label: 'No picture', tone: 'plain', text: 'The slide shows no picture here.' },
  waiting: {
    label: 'Waiting',
    tone: 'warn',
    text: 'Made by AI for this slide, in your theme. Check that it fits the slide before you approve it.',
  },
};

const TOO_TALL = {
  label: 'Picture',
  tone: 'plain' as const,
  text: 'The rebuilt diagram is too tall to fit on one screen, so the page shows the original picture.',
};

/** The Figures tab: each figure of the slide or screen, its versions, and what can be done. */
@Component({
  selector: 'ss-figure-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon],
  template: `
    @if (waiting().length; as n) {
      <p class="intro">
        {{ n }} AI {{ n === 1 ? 'picture' : 'pictures' }} on this {{ noun() }}. Until you approve
        {{ n === 1 ? 'it' : 'one' }}, the {{ noun() }}
        {{ allSlots() ? 'has no picture' : 'uses the original' }}.
      </p>
      @if (n > 1) {
        <button
          ssButton
          size="sm"
          type="button"
          class="approve-all"
          [disabled]="busy()"
          (click)="approveAll.emit(waitingChoices())"
        >
          {{ n === 2 ? 'Approve both' : 'Approve all ' + n }}
        </button>
      }
    } @else {
      <p class="intro">
        {{ figures().length }} {{ figures().length === 1 ? 'figure' : 'figures' }} on this
        {{ noun() }}. Nothing changes on the page until you choose a version.
      </p>
    }
    @for (figure of figures(); track figure.id; let i = $index) {
      <article class="card" [class.card--waiting]="figure.status === 'waiting'">
        <header class="head">
          <span class="icon" aria-hidden="true"><ss-icon [name]="icon(figure)" [size]="20" /></span>
          <div class="name">
            @if (figure.slot) {
              <h3>AI picture</h3>
              <p>Placed by the AI on slide {{ figure.slide }}</p>
            } @else {
              <h3>Figure {{ i + 1 }}</h3>
              <p>{{ kind(figure) }} · from slide {{ figure.slide }}</p>
            }
          </div>
          <span [class]="'tag tag--' + status(figure).tone">
            <ss-icon
              [name]="status(figure).tone === 'warn' ? 'alert' : 'check-circle'"
              [size]="16"
            />
            {{ status(figure).label }}
          </span>
        </header>
        <p [class]="'text text--' + status(figure).tone">{{ status(figure).text }}</p>
        <p class="small">Versions</p>
        <div class="versions" role="group" [attr.aria-label]="'Versions of figure ' + (i + 1)">
          @for (version of figure.versions; track version.key) {
            <button
              type="button"
              class="version"
              [class.version--on]="version.on_page"
              [class.version--blocked]="blocked(figure, version.key)"
              [attr.aria-pressed]="version.on_page"
              [disabled]="busy() || blocked(figure, version.key)"
              [title]="
                blocked(figure, version.key)
                  ? 'Too tall to fit on one screen'
                  : version.on_page
                    ? version.label + ' is on the page'
                    : 'Show ' + version.label + ' on the page'
              "
              (click)="!version.on_page && choose.emit({ figure: figure.id, key: version.key })"
            >
              <span class="thumb" aria-hidden="true">
                @if (previewOf(figure, version.key); as src) {
                  <img [src]="src" alt="" loading="lazy" />
                } @else {
                  <ss-icon [name]="versionIcon(version.key, figure)" [size]="20" />
                }
              </span>
              <span>{{ version.label }}</span>
            </button>
          }
        </div>
        <div class="actions">
          @if (figure.status === 'waiting') {
            <button
              ssButton
              variant="primary"
              size="sm"
              type="button"
              [disabled]="busy()"
              [title]="'Show the AI picture of figure ' + (i + 1) + ' on the ' + noun()"
              (click)="choose.emit({ figure: figure.id, key: latestAi(figure) })"
            >
              Approve
            </button>
            <button
              type="button"
              class="link"
              [disabled]="busy()"
              (click)="choose.emit({ figure: figure.id, key: 'original' })"
            >
              {{ figure.slot ? 'No picture' : 'Keep original' }}
            </button>
            <button
              type="button"
              class="link"
              [disabled]="busy()"
              (click)="openPrompt.emit(figure.id)"
            >
              Try again
            </button>
          } @else if (
            (figure.status === 'unverified' && diagramOnPage(figure)) ||
            figure.status === 'fallback'
          ) {
            <button
              ssButton
              variant="primary"
              size="sm"
              type="button"
              [disabled]="busy()"
              [title]="'I compared figure ' + (i + 1) + ' with the original and it is right'"
              (click)="check.emit(figure.id)"
            >
              <ss-icon name="check-circle" [size]="16" /> Looks right
            </button>
          }
          @if (figure.status === 'waiting') {
            <!-- Approve, Keep original and Try again above. -->
          } @else if (figure.chart) {
            <button
              ssButton
              size="sm"
              type="button"
              [disabled]="busy()"
              (click)="open.emit(figure.id)"
            >
              <ss-icon name="bar-chart" [size]="16" /> Edit numbers
            </button>
          } @else if (figure.can_new_picture) {
            <button
              ssButton
              size="sm"
              type="button"
              [disabled]="busy()"
              (click)="openPrompt.emit(figure.id)"
            >
              <ss-icon name="sparkle" [size]="16" /> New picture with AI
            </button>
            <!-- Crop and remove the background, in the figure editor. -->
            <button
              ssButton
              variant="ghost"
              size="sm"
              type="button"
              [disabled]="busy()"
              (click)="open.emit(figure.id)"
            >
              <ss-icon name="image" [size]="16" /> Edit picture
            </button>
          } @else {
            <!-- One way into the figure editor per card, named after what can be done there. -->
            <button type="button" class="link" (click)="open.emit(figure.id)">Open editor</button>
          }
        </div>
        @if (onSlide(figure)) {
          <!-- Size and place beside the slide, so the change shows on it at once (row 252). -->
          <div class="look" role="group" [attr.aria-label]="'Size of figure ' + (i + 1)">
            <span class="look__name">Size</span>
            @for (size of sizes; track size.value) {
              <button
                type="button"
                class="look__option"
                [disabled]="busy()"
                [attr.aria-pressed]="(figure.size ?? 'large') === size.value"
                (click)="setLook(figure, { size: size.value })"
              >
                {{ size.label }}
              </button>
            }
          </div>
          @if (places()) {
            <div class="look" role="group" [attr.aria-label]="'Place of figure ' + (i + 1)">
              <span class="look__name">Place</span>
              @for (place of placeOptions; track place.value) {
                <button
                  type="button"
                  class="look__option"
                  [disabled]="busy()"
                  [title]="place.title"
                  [attr.aria-pressed]="(figure.place ?? 'auto') === place.value"
                  (click)="setLook(figure, { place: place.value })"
                >
                  {{ place.label }}
                </button>
              }
            </div>
            @if ((figure.place ?? 'auto') === 'auto' && figure.shown_place) {
              <p class="look__now">
                Auto put it {{ placeWord(figure.shown_place) }} on this slide.
              </p>
            }
          }
        }
      </article>
    }
  `,
  styles: `
    .intro {
      margin-bottom: var(--space-4);
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .card {
      margin-bottom: var(--space-4);
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .card--waiting {
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-3) - 1px);
    }
    .approve-all {
      margin: calc(-1 * var(--space-2)) 0 var(--space-4);
    }
    .link:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .head {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
      flex-shrink: 0;
    }
    .name {
      flex: 1;
      min-width: 0;
    }
    h3 {
      font: 600 14px/1.4 var(--font-sans);
    }
    .name p,
    .small {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .small {
      margin: var(--space-3) 0 var(--space-2);
      font-weight: 600;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      padding: 2px var(--space-2);
      border-radius: var(--radius-sm);
      font: 600 12px/1.4 var(--font-sans);
      white-space: nowrap;
    }
    .tag--ok {
      background: var(--color-success-tint);
      color: var(--color-success);
    }
    .tag--warn {
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
    .tag--plain {
      background: var(--color-hover);
      color: var(--color-text-secondary);
    }
    .text {
      margin-top: var(--space-2);
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .text--warn {
      color: var(--color-warning);
    }
    .versions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .version {
      display: grid;
      gap: var(--space-1);
      padding: 0;
      border: 0;
      background: none;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
      cursor: pointer;
    }
    .thumb {
      display: grid;
      place-items: center;
      width: 64px;
      height: 40px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-secondary);
      overflow: hidden;
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .version--on {
      color: var(--color-brand-primary);
      font-weight: 600;
    }
    .version--on .thumb {
      border: 2px solid var(--color-brand-primary);
    }
    /* A version that can not be chosen (a diagram too tall for a fixed slide) looks greyed out,
       not like the others (row 302). */
    .version--blocked {
      color: var(--color-disabled-text);
      cursor: not-allowed;
    }
    .version--blocked .thumb {
      border-style: dashed;
      background: var(--color-hover);
      color: var(--color-disabled-text);
    }
    .version--blocked .thumb img {
      opacity: 0.4;
      filter: grayscale(1);
    }
    .look {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      margin-top: var(--space-3);
    }
    .look__name {
      width: 48px;
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .look__option {
      padding: 4px 10px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill, 999px);
      background: var(--color-surface);
      color: var(--color-text);
      font: 500 13px/1.4 var(--font-sans);
      cursor: pointer;
    }
    .look__option[aria-pressed='true'] {
      border-color: var(--color-brand-primary);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
      font-weight: 600;
    }
    .look__now {
      margin-top: var(--space-1);
      padding-left: 52px;
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      margin-top: var(--space-3);
    }
    .link {
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-brand-primary);
      font: 600 12px/1.4 var(--font-sans);
      cursor: pointer;
    }
  `,
})
export class FigureCards {
  readonly figures = input.required<Figure[]>();
  readonly noun = input('slide');
  readonly busy = input(false);
  /** The link to a picture of a figure by version key, for the small previews. */
  readonly thumbFor = input<((figure: string, key: string) => string) | null>(null);
  readonly choose = output<{ figure: string; key: string }>();
  readonly open = output<string>();
  /** Open the figure editor with the cursor in the prompt of a new AI picture. */
  readonly openPrompt = output<string>();
  /** The lecturer compared an unverified diagram with the original and it is right. */
  readonly check = output<string>();
  /** Put the newest AI picture of every waiting figure on the page. */
  readonly approveAll = output<{ figure: string; key: string }[]>();
  /** Slides only: a lecture screen has no right, left or below. */
  readonly places = input(false);
  readonly look = output<{ figure: string; look: { size: FigureSize } | { place: FigurePlace } }>();
  protected readonly sizes: { value: FigureSize; label: string }[] = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ];
  protected readonly placeOptions: { value: FigurePlace; label: string; title: string }[] = [
    { value: 'auto', label: 'Auto', title: 'Code varies the place from slide to slide' },
    { value: 'right', label: 'Right', title: 'Beside the text, on the right' },
    { value: 'left', label: 'Left', title: 'Beside the text, on the left' },
    { value: 'below', label: 'Below', title: 'Under the text' },
  ];

  /** A picture is on the page: the original, or a new picture (an empty AI place is not). */
  protected onSlide(figure: Figure): boolean {
    const shown = figure.versions.find((v) => v.on_page)?.key ?? '';
    return shown.startsWith('image:') || (shown === 'original' && !figure.slot);
  }

  /** "on the right", "under the text": where Auto put the picture. */
  protected placeWord(place: string | undefined): string {
    return place === 'below' ? 'under the text' : `on the ${place}`;
  }

  protected setLook(figure: Figure, look: { size: FigureSize } | { place: FigurePlace }): void {
    const now = 'size' in look ? (figure.size ?? 'large') : (figure.place ?? 'auto');
    if (now !== ('size' in look ? look.size : look.place))
      this.look.emit({ figure: figure.id, look });
  }

  protected readonly waiting = computed(() => this.figures().filter((f) => f.status === 'waiting'));
  protected readonly waitingChoices = computed(() =>
    this.waiting().map((f) => ({ figure: f.id, key: this.latestAi(f) })),
  );

  /** A picture shows in the version box: an AI picture, or the original picture of a figure. A
   * creative slide's "No picture" and a rebuilt diagram keep their icon. */
  protected previewOf(figure: Figure, key: string): string {
    const url = this.thumbFor();
    const picture =
      key.startsWith('image:') || (key === 'original' && !figure.slot && !figure.chart);
    return url && picture ? url(figure.id, key) : '';
  }

  protected latestAi(figure: Figure): string {
    const made = figure.versions.filter((v) => v.key.startsWith('image:'));
    return made[made.length - 1]?.key ?? 'original';
  }

  protected diagramOnPage(figure: Figure): boolean {
    return figure.versions.some((v) => v.key === 'diagram' && v.on_page);
  }

  protected readonly allSlots = computed(() => this.waiting().every((f) => f.slot));

  protected status(figure: Figure) {
    if (figure.slot) return SLOT[figure.status] ?? STATUS[figure.status];
    return figure.too_tall && figure.status === 'picture' ? TOO_TALL : STATUS[figure.status];
  }

  /** A version that can not be shown: the diagram of a figure too tall for a fixed page. */
  protected blocked(figure: Figure, key: string): boolean {
    return !!figure.too_tall && key === 'diagram';
  }

  protected kind(figure: Figure): string {
    return FIGURE_KIND_LABEL[figure.kind] ?? figure.kind;
  }

  protected icon(figure: Figure): IconName {
    return figure.chart ? 'bar-chart' : 'image';
  }

  protected versionIcon(key: string, figure?: Figure): IconName {
    if (key === 'original') return figure?.slot ? 'x-circle' : 'image';
    // No picture is an X, as in the figure editor (row 228).
    if (key === 'none') return 'close';
    return key === 'diagram' ? 'bar-chart' : 'sparkle';
  }
}
