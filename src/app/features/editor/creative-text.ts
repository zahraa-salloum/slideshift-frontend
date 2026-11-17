import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { CreativeInfo, EditorItem } from '../../core/models/editor.model';
import { Button } from '../../shared/ui/button/button';

/**
 * Figma "Editor · Creative · Your text tab": how much of the deck's text is on the new slides, the
 * lines on no slide (add one to a slide or leave it out), and where each old slide went.
 */
@Component({
  selector: 'ss-creative-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button],
  template: `
    <p class="strong">
      {{ info().kept }} of {{ info().lines }} lines of your text are on the new slides
    </p>
    <p class="hint">
      Lines may be shortened or merged with others.
      @if (info().left_out.length; as n) {
        {{ n === 1 ? 'This line is' : 'These ' + n + ' are' }} on no slide yet.
      } @else {
        Nothing waits for you here.
      }
    </p>
    <div
      class="meter"
      role="meter"
      aria-label="Text on the new slides"
      [attr.aria-valuenow]="info().kept"
      aria-valuemin="0"
      [attr.aria-valuemax]="info().lines"
    >
      <span [style.width.%]="info().lines ? (info().kept / info().lines) * 100 : 100"></span>
    </div>
    @if (info().plan_fallback) {
      <p class="hint warn">
        The plan of new slides could not be read, so each old slide became one new slide.
      </p>
    }

    @if (info().left_out.length) {
      <h3 class="head">
        <span>Left out</span><span>{{ info().left_out.length }}</span>
      </h3>
      <ul role="list" class="cards">
        @for (line of info().left_out; track line.id) {
          <li class="card" [class.card--here]="target(line.suggested) === current()">
            <p class="hint">From slide {{ line.slide }}</p>
            <p class="quote">"{{ line.text }}"</p>
            <div class="actions">
              @if (target(line.suggested); as slide) {
                <button
                  ssButton
                  size="sm"
                  type="button"
                  [disabled]="locked()"
                  (click)="add.emit({ line: line.id, slide })"
                >
                  Add to slide {{ shown(slide) }}
                </button>
              }
              <button
                ssButton
                variant="ghost"
                size="sm"
                type="button"
                [disabled]="locked()"
                (click)="leave.emit(line.id)"
              >
                Leave it out
              </button>
            </div>
          </li>
        }
      </ul>
    }

    <h3 class="head">
      <span>Where your slides went</span><span>{{ moves().length }} → {{ newCount() }}</span>
    </h3>
    <ul role="list" class="moves">
      @for (move of moves(); track move.from) {
        <li>
          <span>{{ move.from }}</span>
          @if (move.to.length) {
            <button type="button" class="link" (click)="goTo.emit(move.to[0])">
              {{ move.label }}
            </button>
          } @else {
            <span class="warn">On no slide</span>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
    }
    .strong {
      font: 600 14px/1.4 var(--font-sans);
    }
    .hint {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .warn {
      color: var(--color-warning);
    }
    .meter {
      height: 8px;
      border-radius: 4px;
      background: var(--color-hover);
      overflow: hidden;
    }
    .meter span {
      display: block;
      height: 100%;
      background: var(--color-brand-primary);
    }
    .head {
      display: flex;
      justify-content: space-between;
      margin-top: var(--space-3);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .cards,
    .moves {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
    }
    .card {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }
    .card--here {
      border-color: var(--color-warning);
      background: var(--color-warning-tint);
    }
    .quote {
      font: 400 14px/1.5 var(--font-sans);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .moves li {
      display: flex;
      justify-content: space-between;
      gap: var(--space-3);
      font: 400 12px/1.4 var(--font-sans);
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
export class CreativeText {
  readonly info = input.required<CreativeInfo>();
  readonly items = input<EditorItem[]>([]);
  /** The key of the slide shown, as a number. */
  readonly current = input(0);
  readonly locked = input(false);
  readonly add = output<{ line: string; slide: number }>();
  readonly leave = output<string>();
  readonly goTo = output<number>();

  /** Slides still in the deck, by key, with the number the lecturer sees. */
  private readonly live = computed(
    () =>
      new Map(
        this.items()
          .filter((i) => !i.deleted)
          .map((i) => [Number(i.key), i.number]),
      ),
  );
  protected readonly newCount = computed(() => this.live().size);

  /** Old slides with the same new slides, joined: "Slides 12 and 13 → New slides 9 and 10". */
  protected readonly moves = computed(() => {
    const rows: { from: string; to: number[]; label: string }[] = [];
    const runs: { first: number; last: number; to: number[] }[] = [];
    for (const move of this.info().moves) {
      const to = move.to.filter((n) => this.live().has(n));
      const last = runs[runs.length - 1];
      if (last && last.last === move.slide - 1 && last.to.join() === to.join())
        last.last = move.slide;
      else runs.push({ first: move.slide, last: move.slide, to });
    }
    for (const run of runs) {
      const from =
        run.first === run.last
          ? `Slide ${run.first}`
          : run.last === run.first + 1
            ? `Slides ${run.first} and ${run.last}`
            : `Slides ${run.first} to ${run.last}`;
      const shown = run.to.map((n) => this.shown(n));
      const label =
        shown.length === 1
          ? `New slide ${shown[0]}`
          : `New slides ${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
      rows.push({ from, to: run.to, label });
    }
    return rows;
  });

  /** The slide a line can be added to: the one suggested, or the slide shown. */
  protected target(suggested: number | null): number | null {
    if (suggested !== null && this.live().has(suggested)) return suggested;
    return this.live().has(this.current()) ? this.current() : null;
  }

  /** The number the lecturer sees for a slide key (it changes after a slide is deleted). */
  protected shown(key: number): number {
    return this.live().get(key) ?? key;
  }
}
