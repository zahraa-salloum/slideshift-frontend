import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

import { TemplatesApi } from '../../core/data/templates.api';
import { ExamplePage, Template, TemplateKind } from '../../core/models/template.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ExampleFrame } from '../../shared/ui/example-frame/example-frame';
import { Icon } from '../../shared/ui/icon/icon';
import { LoadMore } from '../../shared/ui/load-more/load-more';
import { peekSpot, rememberSpot, restoreSpot } from '../../shared/utils/list-spot';

interface Card {
  template: Template;
  /** The big and the small thumbnail: real pages in SlideShift's colours. */
  main: ExamplePage | null;
  side: ExamplePage | null;
}

/** Templates shown at a time: each card draws real example pages, so more come on scrolling (row 220). */
const PAGE = 6;

const TEXT: Record<TemplateKind, { title: string; summary: string }> = {
  slides: {
    title: 'Slide templates',
    summary:
      'Built in looks for slides. Every look uses your course colours and has all 8 layouts.',
  },
  lesson: {
    title: 'Lesson templates',
    summary:
      'Built in templates for interactive lectures. Each one has all 13 components, shows one screen at a time with its own Back and Next buttons, and uses your course colours.',
  },
};

const FAVORITES_TEXT = {
  title: 'Favourite templates',
  summary: 'The slide and lesson templates you marked with the heart.',
};

/** A template's key across both kinds: a slide and a lesson template may share an id. */
function keyOf(template: Template): string {
  return `${template.kind}/${template.id}`;
}

/** "Default in CMPS 200 and CMPS 211" */
export function defaultLine(codes: string[]): string {
  if (!codes.length) return 'Not used as a default yet';
  const list =
    codes.length === 1 ? codes[0] : `${codes.slice(0, -1).join(', ')} and ${codes.at(-1)}`;
  return `Default in ${list}`;
}

/** Figma "Slide templates" and "Lesson templates": every built in template with real examples. */
@Component({
  selector: 'ss-templates-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, ExampleFrame, Icon, LoadMore],
  templateUrl: './templates-page.html',
  styleUrl: './templates-page.css',
})
export class TemplatesPage {
  private readonly api = inject(TemplatesApi);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly data = inject(ActivatedRoute).snapshot.data['kind'];
  /** Where this list was when a preview was opened from it: put back once its cards are drawn. */
  private readonly listName: string = this.data ?? 'slides';
  private readonly spot = peekSpot(this.listName);
  /** The favourites page lists both kinds, the heart's templates only (row 230). */
  protected readonly favorites = this.data === 'favorites';
  protected readonly kind: TemplateKind = this.data === 'lesson' ? 'lesson' : 'slides';
  protected readonly text = this.favorites ? FAVORITES_TEXT : TEXT[this.kind];

  /** The templates shown: undefined while loading, null when they could not be loaded. */
  private readonly list = signal<Template[] | null | undefined>(undefined);
  protected readonly failed = computed(() => this.list() === null);
  private readonly shown = signal(this.spot?.shown ?? PAGE);
  /** The example pages of each template, fetched once its card is shown. */
  private readonly examples = signal<Record<string, ExamplePage[] | null>>({});
  private readonly asked = new Set<string>();
  protected readonly cards = computed<Card[] | undefined>(() => {
    const list = this.list();
    if (!list) return undefined;
    const examples = this.examples();
    return list
      .slice(0, this.shown())
      .map((template) =>
        keyOf(template) in examples
          ? this.card(template, examples[keyOf(template)] ?? [])
          : { template, main: null, side: null },
      );
  });
  protected readonly hasMore = computed(() => this.shown() < (this.list()?.length ?? 0));
  /** Cards shown whose examples are still on their way. */
  protected readonly loadingMore = computed(() =>
    (this.cards() ?? []).some((card) => !(keyOf(card.template) in this.examples())),
  );

  constructor() {
    (this.favorites ? this.api.favorites() : this.api.list(this.kind, true))
      .pipe(catchError(() => of(null)))
      .subscribe((list) => {
        this.list.set(list);
        if (list) restoreSpot(this.listName, this.injector);
      });
    effect(() => {
      const cards = this.cards() ?? [];
      untracked(() => {
        for (const { template } of cards) {
          const key = keyOf(template);
          if (this.asked.has(key)) continue;
          this.asked.add(key);
          this.api
            .example(template.kind, template.id, template.colors ?? null)
            .pipe(catchError(() => of(null)))
            .subscribe((example) =>
              this.examples.update((all) => ({ ...all, [key]: example?.pages ?? null })),
            );
        }
      });
    });
  }

  /**
   * The heart: mark a template as a favourite or take the mark off. On the favourites page a
   * template whose mark is taken off leaves the list.
   */
  protected toggleFavorite(template: Template): void {
    const on = !template.favorite;
    const update = (value: boolean) =>
      this.list.update((list) =>
        list
          ?.map((t) => (keyOf(t) === keyOf(template) ? { ...t, favorite: value } : t))
          .filter((t) => !this.favorites || t.favorite),
      );
    update(on);
    this.api.setFavorite(template.kind, template.id, on).subscribe({ error: () => update(!on) });
  }

  protected key(template: Template): string {
    return keyOf(template);
  }

  /** Before a preview opens: where the list is, to come back to it (row 323). */
  protected remember(template: Template, event: Event): void {
    rememberSpot(this.listName, this.router.url, keyOf(template), event, this.shown());
  }

  protected previewPath(template: Template): string[] {
    return ['/templates', template.kind === 'slides' ? 'slides' : 'lessons', template.id];
  }

  protected more(): void {
    this.shown.update((n) => n + PAGE);
  }
  protected readonly defaultLine = defaultLine;

  private card(template: Template, pages: ExamplePage[]): Card {
    if (template.kind === 'lesson')
      return { template, main: pages[0] ?? null, side: pages[0] ?? null };
    return {
      template,
      main: pages.find((p) => p.key === 'bullets') ?? pages[0] ?? null,
      side: pages.find((p) => p.key === 'title') ?? null,
    };
  }
}
