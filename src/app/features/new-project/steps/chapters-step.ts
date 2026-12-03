import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { WizardApi } from '../../../core/data/wizard.api';
import { DetectedChapters, VideoChapter } from '../../../core/models/wizard.model';
import { Alert } from '../../../shared/ui/alert/alert';
import { WizardStore } from '../wizard.store';

const FOUND_BY: Record<DetectedChapters['found_by'], string> = {
  bookmarks: "from the PDF's bookmarks",
  titles: 'from the chapter titles in your deck',
  blocks: 'as blocks of pages, since the deck has no chapters marked',
};

/**
 * Step 3 of a Video project: the chapters, one video each. Code finds them in the deck (no model
 * call); the lecturer can rename, join a chapter with the one before it, or leave it out.
 */
@Component({
  selector: 'ss-chapters-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert],
  template: `
    <div class="intro">
      <h1 class="text-h1">Choose the chapters</h1>
      <p>Each chapter becomes one narrated, animated video.</p>
    </div>

    @if (error()) {
      <ss-alert tone="error">{{ error() }}</ss-alert>
    } @else if (!chapters().length) {
      <p class="hint" aria-live="polite">Finding the chapters…</p>
    } @else {
      @if (splitCount()) {
        <ss-alert tone="info">
          {{ splitCount() }} long chapter{{ splitCount() === 1 ? ' was' : 's were' }} split into
          parts, so every video stays under {{ maxMinutes() }} minutes and each step can be
          explained with a drawing.
        </ss-alert>
      }
      @if (kept().length > maxVideos()) {
        <ss-alert tone="error">
          This document needs {{ kept().length }} videos and one project makes at most
          {{ maxVideos() }}. Leave some chapters out, or upload a shorter part of the document.
        </ss-alert>
      }
      @if (joinError()) {
        <ss-alert tone="error">{{ joinError() }}</ss-alert>
      }
      <div class="bar">
        <p class="count" aria-live="polite">
          {{ kept().length }} of {{ chapters().length }} chapters, found {{ foundBy() }}
        </p>
        <button type="button" class="link" (click)="find()">Find them again</button>
      </div>
      <ol class="chapters" role="list">
        @for (chapter of chapters(); track $index; let i = $index) {
          <li class="chapter" [class.chapter--off]="!chapter.on">
            <input
              type="checkbox"
              [checked]="chapter.on"
              [attr.aria-label]="'Make a video of chapter ' + (i + 1)"
              (change)="toggle(i, $event)"
            />
            <input
              class="title"
              type="text"
              maxlength="120"
              [value]="chapter.title"
              [attr.aria-label]="'Title of chapter ' + (i + 1)"
              (change)="rename(i, $event)"
            />
            <span class="pages"
              >pages {{ chapter.first }} to {{ chapter.last }}
              @if (chapter.minutes) {
                · about {{ chapter.minutes }} min
              }
            </span>
            @if (i > 0) {
              <button type="button" class="link" (click)="join(i)">Join with the one above</button>
            }
          </li>
        }
      </ol>
      @if (!kept().length) {
        <ss-alert tone="warning">Choose at least one chapter.</ss-alert>
      }
    }
  `,
  styleUrls: ['./step.css'],
  styles: `
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-4);
    }
    .count {
      font: 600 14px/1.4 var(--font-sans);
    }
    .hint {
      color: var(--color-text-secondary);
    }
    .chapters {
      display: grid;
      gap: var(--space-2);
      margin: 0 0 var(--space-4);
      padding: 0;
      list-style: none;
    }
    .chapter {
      display: grid;
      grid-template-columns: auto 1fr auto auto;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }
    .chapter--off {
      opacity: 0.55;
    }
    .chapter input[type='checkbox'] {
      width: 18px;
      height: 18px;
      accent-color: var(--color-brand-primary);
    }
    .title {
      font: inherit;
      padding: var(--space-2);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
    }
    .pages {
      color: var(--color-text-secondary);
      font-size: 13px;
      white-space: nowrap;
    }
    .link {
      border: 0;
      background: none;
      color: var(--color-brand-primary);
      font: 600 13px/1.4 var(--font-sans);
      cursor: pointer;
      white-space: nowrap;
    }
    @media (max-width: 640px) {
      .chapter {
        grid-template-columns: auto 1fr;
      }
    }
  `,
})
export class ChaptersStep {
  protected readonly store = inject(WizardStore);
  private readonly api = inject(WizardApi);

  protected readonly chapters = signal<
    (VideoChapter & { on: boolean; minutes?: number; split?: boolean })[]
  >([]);
  protected readonly foundBy = signal('');
  protected readonly error = signal('');
  protected readonly joinError = signal('');
  protected readonly maxMinutes = signal(10);
  protected readonly maxVideos = signal(30);
  protected readonly splitCount = computed(() => {
    const titles = new Set(
      this.chapters()
        .filter((c) => c.split)
        .map((c) => c.title.replace(/ \(part \d+ of \d+\)$/, '')),
    );
    return titles.size;
  });
  protected readonly kept = computed(() => this.chapters().filter((c) => c.on));

  constructor() {
    const saved = this.store.videoAi().chapters;
    if (saved.length) {
      this.chapters.set(saved.map((c) => ({ ...c, on: true })));
      this.foundBy.set('earlier');
    } else {
      this.find();
    }
  }

  protected find(): void {
    const deck = this.store.deck();
    if (!deck) return;
    this.error.set('');
    this.api.chapters(deck.id).subscribe({
      next: (found) => {
        this.foundBy.set(FOUND_BY[found.found_by]);
        this.maxMinutes.set(found.max_minutes ?? 10);
        this.maxVideos.set(found.max_videos ?? 30);
        this.chapters.set(
          found.chapters.map((c) => ({
            title: c.title,
            first: c.first,
            last: c.last,
            on: true,
            minutes: c.minutes,
            split: c.split,
          })),
        );
        this.commit();
      },
      error: () =>
        this.error.set('The chapters could not be found. Go back and upload the deck again.'),
    });
  }

  protected toggle(index: number, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.chapters.update((list) => list.map((c, i) => (i === index ? { ...c, on } : c)));
    this.commit();
  }

  protected rename(index: number, event: Event): void {
    const title = (event.target as HTMLInputElement).value.trim().slice(0, 120);
    this.chapters.update((list) =>
      list.map((c, i) => (i === index && title ? { ...c, title } : c)),
    );
    this.commit();
  }

  /** A chapter too short for a video of its own joins the chapter before it. */
  protected join(index: number): void {
    const list = this.chapters();
    const minutes = (list[index - 1].minutes ?? 0) + (list[index].minutes ?? 0);
    if (minutes > this.maxMinutes()) {
      this.joinError.set(
        `Joining these makes a video of about ${Math.round(minutes)} minutes. A video teaches at most ` +
          `${this.maxMinutes()} minutes well, so they stay apart.`,
      );
      return;
    }
    this.joinError.set('');
    this.chapters.update((list) => {
      const next = [...list];
      next[index - 1] = {
        ...next[index - 1],
        last: next[index].last,
        on: next[index - 1].on || next[index].on,
        minutes:
          Math.round(((next[index - 1].minutes ?? 0) + (next[index].minutes ?? 0)) * 10) / 10,
      };
      next.splice(index, 1);
      return next;
    });
    this.commit();
  }

  /** The chapters kept go to the run; their pages are the slides it reads. */
  private commit(): void {
    const kept = this.kept();
    this.store.videoAi.update((ai) => ({
      ...ai,
      chapters: kept.map(({ title, first, last }) => ({ title, first, last })),
    }));
    const pages = new Set<number>();
    for (const c of kept) for (let n = c.first; n <= c.last; n++) pages.add(n);
    this.store.selected.set(pages);
    this.store.save();
  }
}
