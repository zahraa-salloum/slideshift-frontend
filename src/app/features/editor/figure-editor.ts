import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';

import { toApiError } from '../../core/http/api-error';
import {
  FIGURE_KIND_LABEL,
  Figure,
  FigurePlace,
  FigureSize,
  PictureDraft,
} from '../../core/models/editor.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';
import { CropBox, CropBoxEditor, FULL_BOX } from './crop-box';

const MAX_PROMPT = 1000;

/** A style for a new picture: one click adds its sentence to the prompt, a second takes it out. */
export interface PictureStyle {
  label: string;
  text: string;
}

/** The styles above the prompt. "Slide colours" is added when the course has colours to name. */
export function pictureStyles(colors: string | undefined): PictureStyle[] {
  const styles: PictureStyle[] = [
    {
      label: 'Clean and flat',
      text: 'Draw it as a clean, flat illustration made of simple shapes.',
    },
    { label: 'Line drawing', text: 'Draw it as a simple line drawing with dark lines on white.' },
    {
      label: 'Same look, sharper',
      text: 'Keep the same look and layout, only sharper and cleaner.',
    },
    { label: 'Realistic photo', text: 'Make it a realistic photo.' },
    { label: 'No text', text: 'Leave out all writing: no words, letters or numbers.' },
  ];
  if (colors)
    styles.splice(1, 0, { label: 'Slide colours', text: `Use mostly ${colors} colours.` });
  return styles;
}

/** The prompt with a style's sentence added at the end, or taken out when it is there. */
export function toggleStyle(prompt: string, text: string, max = MAX_PROMPT): string {
  if (prompt.includes(text)) {
    return prompt
      .replace(text, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }
  const joined = prompt.trim() ? `${prompt.trim()} ${text}` : text;
  return joined.length <= max ? joined : prompt;
}

/** A drafted prompt goes under what the lecturer already wrote, never over it. */
export function withDraft(prompt: string, draft: string, max = MAX_PROMPT): string {
  const joined = prompt.trim() ? `${prompt.trim()}\n\n${draft}` : draft;
  return joined.slice(0, max);
}

/** "12", "" (a gap), or null when the text is not a number. */
export function parseValue(text: string): number | null | undefined {
  const clean = text.trim().replace(/,/g, '');
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Figma "Editor · Lesson · Figure editor" and "AI picture": the original picture next to a
 * version, the chart numbers to edit, and a new picture from the image model. Choosing a
 * version, saving numbers and making a picture are each one request; the page is rebuilt
 * and checked by the pipeline every time.
 */
@Component({
  selector: 'ss-figure-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Alert, Button, Icon, PageFrame, CropBoxEditor],
  templateUrl: './figure-editor.html',
  styleUrl: './figure-editor.css',
})
export class FigureEditor {
  readonly figure = input.required<Figure>();
  readonly number = input(1);
  /** Builds the address of one version of this figure. */
  readonly urlFor = input.required<(key: string) => string>();
  readonly busy = input(false);
  /** What is being done to the figure now ("Cropping the picture"), shown over the picture. */
  readonly working = input<string | null>(null);
  /** Why the last change to the figure (crop, remove background) was refused, shown here. */
  readonly error = input<string | null>(null);
  /** Asks the text model for a first prompt (Write it for me). Not set: the button is hidden. */
  readonly drafter = input<((figureId: string) => Observable<PictureDraft>) | null>(null);
  /** Goes up each time New picture with AI is used: the prompt gets the cursor and comes into view. */
  readonly focusPrompt = input(0);
  readonly closed = output<void>();
  readonly chosen = output<string>();
  readonly saveNumbers = output<(number | null)[][]>();
  readonly generate = output<string>();
  /** Keep a part of the selected picture. The whole picture, FULL_BOX, takes a crop back. */
  readonly crop = output<{ version: string; box: CropBox }>();
  /** Remove the flat background of the selected picture (true) or put it back (false). */
  readonly background = output<{ version: string; remove: boolean }>();
  /** Slides only: a lecture screen has no right, left or below. */
  readonly places = input(false);
  readonly look = output<{ size: FigureSize } | { place: FigurePlace }>();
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

  protected setLook(look: { size: FigureSize } | { place: FigurePlace }): void {
    const current = 'size' in look ? (this.figure().size ?? 'large') : (this.figure().place ?? 'auto');
    const wanted = 'size' in look ? look.size : look.place;
    if (current !== wanted) this.look.emit(look);
  }

  protected readonly maxPrompt = MAX_PROMPT;
  protected readonly selected = signal('original');
  protected readonly cells = signal<string[][]>([]);
  protected readonly cellError = signal<string | null>(null);
  protected prompt = '';
  protected readonly styles = computed(() => pictureStyles(this.figure().colors));
  protected readonly drafting = signal(false);
  /** The crop box is being drawn on the selected picture. */
  protected readonly cropping = signal(false);
  protected readonly cropDraft = signal<CropBox>(FULL_BOX);
  protected readonly draftNote = signal<string | null>(null);
  protected readonly draftError = signal<string | null>(null);
  private seenId: string | null = null;
  private seen: string[] = [];

  protected readonly kind = computed(
    () => FIGURE_KIND_LABEL[this.figure().kind] ?? this.figure().kind,
  );
  protected readonly onPage = computed(
    () => this.figure().versions.find((v) => v.on_page)?.key ?? 'original',
  );
  /**
   * The diagram is too tall for one screen or slide: the page can only show the picture, so the
   * diagram can be looked at but not used, and its numbers are not edited.
   */
  protected readonly blocked = computed(
    () => !!this.figure().too_tall && this.selected() === 'diagram',
  );
  protected readonly selectedLabel = computed(
    () => this.figure().versions.find((v) => v.key === this.selected())?.label ?? '',
  );
  /** The crop kept of the selected picture, or null when it is not cropped. */
  protected readonly savedCrop = computed<CropBox | null>(
    () => (this.figure().crops?.[this.selected()] as CropBox | undefined) ?? null,
  );
  /** The selected picture shows without its background. */
  protected readonly cleared = computed(
    () => this.figure().backgrounds?.includes(this.selected()) ?? false,
  );
  protected readonly changed = computed(() => {
    const chart = this.figure().chart;
    if (!chart) return false;
    return this.cells().some((row, s) =>
      row.some((cell, c) => parseValue(cell) !== (chart.series[s]?.values[c] ?? null)),
    );
  });

  private readonly promptBox = viewChild<ElementRef<HTMLTextAreaElement>>('promptBox');
  private focusedFor = 0;

  constructor() {
    // New picture with AI: once the editor is drawn, the prompt is in view with the cursor in it,
    // also when the editor was already open on another figure.
    afterRenderEffect(() => {
      const box = this.promptBox()?.nativeElement;
      if (!this.focusPrompt() || !box || this.focusedFor === this.focusPrompt()) return;
      this.focusedFor = this.focusPrompt();
      box.scrollIntoView({ block: 'center' });
      box.focus({ preventScroll: true });
    });
    // A figure opens on the version that is on the page. When a new picture arrives, it is
    // shown as the preview so the lecturer can compare it before choosing it.
    effect(() => {
      const figure = this.figure();
      untracked(() => {
        const keys = figure.versions.map((v) => v.key);
        const added = keys.filter((k) => !this.seen.includes(k));
        if (figure.id !== this.seenId) {
          // A waiting AI picture opens on its newest version, with the prompt it was made from,
          // so the lecturer can compare it and change the prompt before trying again.
          const made = keys.filter((k) => k.startsWith('image:'));
          this.selected.set(
            figure.status === 'waiting' && made.length ? made[made.length - 1] : this.onPage(),
          );
          this.prompt = figure.prompt ?? '';
          this.draftNote.set(null);
          this.draftError.set(null);
        } else if (added.some((k) => k.startsWith('image:'))) {
          this.selected.set(added[added.length - 1]);
        } else if (!keys.includes(this.selected())) {
          this.selected.set(this.onPage());
        }
        this.cropping.set(false);
        this.seenId = figure.id;
        this.seen = keys;
        this.resetNumbers();
      });
    });
  }

  protected startCrop(): void {
    this.cropDraft.set(this.savedCrop() ?? [0.1, 0.1, 0.9, 0.9]);
    this.cropping.set(true);
  }

  protected saveCrop(): void {
    this.crop.emit({ version: this.selected(), box: this.cropDraft() });
    this.cropping.set(false);
  }

  protected removeCrop(): void {
    this.crop.emit({ version: this.selected(), box: FULL_BOX });
  }

  protected toggleBackground(): void {
    this.background.emit({ version: this.selected(), remove: !this.cleared() });
  }

  /** The address of a picture version. A cleared one gets its own address, so the browser asks
   * for the picture without its background instead of showing the one it kept. */
  protected pictureUrl(key: string): string {
    const url = this.urlFor()(key);
    return this.figure().backgrounds?.includes(key) ? url + '&bg=removed' : url;
  }

  protected isImage(key: string): boolean {
    return key !== 'diagram' && key !== 'none';
  }

  /** Versions whose small picture could not be loaded: they show the icon instead. */
  protected readonly brokenThumbs = signal<ReadonlySet<string>>(new Set());

  /** A version's small picture: the picture itself, or null for the diagram, no picture and a
   * creative slide's empty place (row 228). */
  protected thumbUrl(key: string): string | null {
    if (key === 'diagram' || key === 'none' || this.brokenThumbs().has(key)) return null;
    if (key === 'original' && this.figure().slot) return null;
    return this.pictureUrl(key);
  }

  protected thumbBroken(key: string): void {
    this.brokenThumbs.update((keys) => new Set([...keys, key]));
  }

  protected setCell(series: number, category: number, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.cells.update((rows) =>
      rows.map((row, s) =>
        s === series ? row.map((cell, c) => (c === category ? value : cell)) : row,
      ),
    );
  }

  protected wasValue(series: number, category: number): number | null {
    return this.figure().chart?.series[series]?.values[category] ?? null;
  }

  protected resetNumbers(): void {
    const chart = this.figure().chart;
    this.cellError.set(null);
    this.cells.set(
      chart ? chart.series.map((s) => s.values.map((v) => (v === null ? '' : String(v)))) : [],
    );
  }

  protected submitNumbers(): void {
    const values = this.cells().map((row) => row.map(parseValue));
    if (values.some((row) => row.some((v) => v === undefined))) {
      this.cellError.set('Every box needs a number, or stays empty for a gap.');
      return;
    }
    this.cellError.set(null);
    this.saveNumbers.emit(values as (number | null)[][]);
  }

  protected hasStyle(style: PictureStyle): boolean {
    return this.prompt.includes(style.text);
  }

  protected setStyle(style: PictureStyle): void {
    this.prompt = toggleStyle(this.prompt, style.text);
  }

  /** Write it for me: the drafted prompt fills the box (under any words already there). */
  protected writeDraft(): void {
    const drafter = this.drafter();
    if (!drafter || this.drafting()) return;
    const id = this.figure().id;
    this.drafting.set(true);
    this.draftError.set(null);
    drafter(id).subscribe({
      next: (draft) => {
        if (this.figure().id !== id) return;
        this.prompt = withDraft(this.prompt, draft.prompt);
        this.draftNote.set(
          !draft.labels.length
            ? 'Written from the picture. Read it before you generate.'
            : draft.from_slide
              ? 'The labels are spelled as on your slide. Read it before you generate.'
              : 'This picture has no text on the slide to check against: check every label.',
        );
        this.drafting.set(false);
      },
      error: (error: unknown) => {
        this.draftError.set(toApiError(error).message);
        this.drafting.set(false);
      },
    });
  }

  protected submitPrompt(): void {
    const text = this.prompt.trim();
    if (text.length >= 3) this.generate.emit(text);
  }
}
