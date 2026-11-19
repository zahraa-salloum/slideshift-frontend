import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

import { TemplatesApi } from '../../core/data/templates.api';
import { ExamplePage, Template, TemplateKind } from '../../core/models/template.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ExampleFrame } from '../../shared/ui/example-frame/example-frame';
import { Icon } from '../../shared/ui/icon/icon';
import { LoadMore } from '../../shared/ui/load-more/load-more';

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
  protected readonly kind: TemplateKind =
    inject(ActivatedRoute).snapshot.data['kind'] === 'lesson' ? 'lesson' : 'slides';
  protected readonly text = TEXT[this.kind];

  /** Every template of the kind, null when the list could not be loaded. */
  private readonly list = toSignal(
    this.api.list(this.kind, true).pipe(catchError(() => of<Template[] | null>(null))),
  );
  protected readonly failed = computed(() => this.list() === null);
  private readonly shown = signal(PAGE);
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
        template.id in examples
          ? this.card(template, examples[template.id] ?? [])
          : { template, main: null, side: null },
      );
  });
  protected readonly hasMore = computed(() => this.shown() < (this.list()?.length ?? 0));
  /** Cards shown whose examples are still on their way. */
  protected readonly loadingMore = computed(() =>
    (this.cards() ?? []).some((card) => !(card.template.id in this.examples())),
  );

  constructor() {
    effect(() => {
      const cards = this.cards() ?? [];
      untracked(() => {
        for (const { template } of cards) {
          if (this.asked.has(template.id)) continue;
          this.asked.add(template.id);
          this.api
            .example(this.kind, template.id, null)
            .pipe(catchError(() => of(null)))
            .subscribe((example) =>
              this.examples.update((all) => ({ ...all, [template.id]: example?.pages ?? null })),
            );
        }
      });
    });
  }

  protected more(): void {
    this.shown.update((n) => n + PAGE);
  }
  protected readonly defaultLine = defaultLine;

  private card(template: Template, pages: ExamplePage[]): Card {
    if (this.kind === 'lesson') return { template, main: pages[0] ?? null, side: pages[0] ?? null };
    return {
      template,
      main: pages.find((p) => p.key === 'bullets') ?? pages[0] ?? null,
      side: pages.find((p) => p.key === 'title') ?? null,
    };
  }
}
