import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, switchMap } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { Template, TemplateKind } from '../../../core/models/template.model';
import { ExampleFrame } from '../example-frame/example-frame';
import { Icon } from '../icon/icon';

const HEX = /^#[0-9a-f]{6}$/i;
let nextId = 0;

/**
 * A row of small template cards, as on the Templates pages: a real example page in the chosen
 * colours, the name, a short description and a preview link. Three show at a time and the arrows
 * move one card. The cards are native radios, so arrow keys and screen readers work as in a list.
 */
@Component({
  selector: 'ss-template-carousel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ExampleFrame, Icon],
  template: `
    <div class="frame">
      <button
        type="button"
        class="arrow"
        aria-label="Earlier templates"
        [disabled]="atStart()"
        (click)="move(-1)"
      >
        <ss-icon name="chevron-left" [size]="20" />
      </button>
      <div #track class="track" role="radiogroup" [attr.aria-label]="label()" (scroll)="measure()">
        @for (template of templates(); track template.id) {
          <label class="card" [class.card--on]="selected() === template.id">
            <input
              type="radio"
              class="sr-only"
              [name]="name"
              [value]="template.id"
              [checked]="selected() === template.id"
              (change)="picked.emit(template.id)"
            />
            <span class="thumb" aria-hidden="true">
              @if (pages()[template.id]; as html) {
                <ss-example-frame
                  [html]="html"
                  [height]="kind() === 'slides' ? 720 : 800"
                  [label]="template.name + ' example'"
                />
              }
            </span>
            <span class="name">{{ template.name }}</span>
            <span class="description">{{ template.description }}</span>
            <a
              class="preview"
              target="_blank"
              [routerLink]="previewLink(template.id)"
              [queryParams]="previewQuery()"
              (click)="$event.stopPropagation()"
              ><ss-icon name="eye" [size]="16" /> Preview<span class="sr-only">
                {{ template.name }} in your colours</span
              ></a
            >
          </label>
        }
      </div>
      <button
        type="button"
        class="arrow"
        aria-label="More templates"
        [disabled]="atEnd()"
        (click)="move(1)"
      >
        <ss-icon name="chevron-right" [size]="20" />
      </button>
    </div>
  `,
  styleUrl: './template-carousel.css',
})
export class TemplateCarousel {
  readonly kind = input.required<TemplateKind>();
  readonly templates = input<Template[]>([]);
  readonly selected = input<string>('');
  /** main, second, text, background: the example pages are drawn in these. */
  readonly colors = input<string[]>([]);
  /** The chosen font, built into the examples (row 226). */
  readonly font = input<string>('');
  readonly label = input('Templates');
  readonly picked = output<string>();

  private readonly api = inject(TemplatesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  protected readonly name = `template-${nextId++}`;
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);

  /** The example page of every template, by id, made again when the colours change. */
  protected readonly pages = toSignal(
    toObservable(
      computed(() => {
        const colors = this.colors();
        const valid = colors.length === 4 && colors.every((c) => HEX.test(c));
        return `${this.kind()}|${this.templates()
          .map((t) => t.id)
          .join(',')}|${valid ? colors.join(',') : ''}|${this.font()}`;
      }),
    ).pipe(
      distinctUntilChanged(),
      debounceTime(300),
      switchMap((key) => {
        const [kind, ids, joined, font] = key.split('|');
        const colors = joined ? joined.split(',') : null;
        const list = ids ? ids.split(',') : [];
        if (!list.length) return of({} as Record<string, string>);
        return forkJoin(
          list.map((id) =>
            this.api.example(kind as TemplateKind, id, colors, font || null).pipe(
              map((ex) => {
                const page =
                  kind === 'slides'
                    ? (ex.pages.find((p) => p.key === 'bullets') ?? ex.pages[0])
                    : ex.pages[0];
                return [id, page?.html ?? ''] as const;
              }),
              catchError(() => of([id, ''] as const)),
            ),
          ),
        ).pipe(map((pairs) => Object.fromEntries(pairs)));
      }),
    ),
    { initialValue: {} as Record<string, string> },
  );

  constructor() {
    // The chosen template is always in view, also when the list first appears.
    effect(() => {
      const id = this.selected();
      const count = this.templates().length;
      untracked(() =>
        afterNextRender(
          () => {
            if (count) this.reveal(id);
            this.measure();
          },
          { injector: this.injector },
        ),
      );
    });
    // The arrows follow the track: its first layout, a resize, and the cards loading in.
    afterNextRender(() => {
      const track = this.track()?.nativeElement;
      if (!track || typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => {
        if (this.templates().length) this.reveal(this.selected());
        this.measure();
      });
      observer.observe(track);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected previewLink(id: string): string[] {
    return ['/templates', this.kind() === 'slides' ? 'slides' : 'lessons', id];
  }

  /** In the wizard and the course settings the template is being chosen already: the preview
   * leaves out Start a project with this template (from=choice, row 231). */
  protected previewQuery(): Record<string, string> {
    return {
      ...(this.colors().length === 4 ? { colors: this.colors().join(',') } : {}),
      from: 'choice',
    };
  }

  /** One card further, or back. */
  protected move(step: number): void {
    const track = this.track()?.nativeElement;
    const card = track?.querySelector<HTMLElement>('.card');
    if (!track || !card) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: step * (card.offsetWidth + gap), behavior: 'smooth' });
    // A scroll event comes with every frame of the move; this catches the end even without one.
    setTimeout(() => this.measure(), 450);
  }

  protected measure(): void {
    const track = this.track()?.nativeElement;
    if (!track) return;
    this.atStart.set(track.scrollLeft <= 4);
    this.atEnd.set(track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }

  private reveal(id: string): void {
    const track = this.track()?.nativeElement;
    const cards = Array.from(track?.querySelectorAll<HTMLElement>('.card') ?? []);
    const index = this.templates().findIndex((t) => t.id === id);
    const card = cards[index];
    if (!track || !card) return;
    const left =
      card.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    if (left < track.scrollLeft || left + card.offsetWidth > track.scrollLeft + track.clientWidth) {
      track.scrollTo({ left: left - (track.clientWidth - card.offsetWidth) / 2 });
    }
  }
}
