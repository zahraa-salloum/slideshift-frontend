import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { FIGURE_KIND_LABEL, Figure } from '../../core/models/editor.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';

const MAX_PROMPT = 1000;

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
  imports: [FormsModule, Alert, Button, Icon, PageFrame],
  templateUrl: './figure-editor.html',
  styleUrl: './figure-editor.css',
})
export class FigureEditor {
  readonly figure = input.required<Figure>();
  readonly number = input(1);
  /** Builds the address of one version of this figure. */
  readonly urlFor = input.required<(key: string) => string>();
  readonly busy = input(false);
  readonly closed = output<void>();
  readonly chosen = output<string>();
  readonly saveNumbers = output<(number | null)[][]>();
  readonly generate = output<string>();

  protected readonly maxPrompt = MAX_PROMPT;
  protected readonly selected = signal('original');
  protected readonly cells = signal<string[][]>([]);
  protected readonly cellError = signal<string | null>(null);
  protected prompt = '';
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
  protected readonly changed = computed(() => {
    const chart = this.figure().chart;
    if (!chart) return false;
    return this.cells().some((row, s) =>
      row.some((cell, c) => parseValue(cell) !== (chart.series[s]?.values[c] ?? null)),
    );
  });

  constructor() {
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
        } else if (added.some((k) => k.startsWith('image:'))) {
          this.selected.set(added[added.length - 1]);
        } else if (!keys.includes(this.selected())) {
          this.selected.set(this.onPage());
        }
        this.seenId = figure.id;
        this.seen = keys;
        this.resetNumbers();
      });
    });
  }

  protected isImage(key: string): boolean {
    return key !== 'diagram';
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

  protected submitPrompt(): void {
    const text = this.prompt.trim();
    if (text.length >= 3) this.generate.emit(text);
  }
}
