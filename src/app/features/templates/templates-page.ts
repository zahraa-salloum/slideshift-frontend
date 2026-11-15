import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

import { TemplatesApi } from '../../core/data/templates.api';
import { ExamplePage, Template, TemplateKind } from '../../core/models/template.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ExampleFrame } from '../../shared/ui/example-frame/example-frame';
import { Icon } from '../../shared/ui/icon/icon';

interface Card {
  template: Template;
  /** The big and the small thumbnail: real pages in SlideShift's colours. */
  main: ExamplePage | null;
  side: ExamplePage | null;
}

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
  imports: [RouterLink, Alert, Button, ExampleFrame, Icon],
  templateUrl: './templates-page.html',
  styleUrl: './templates-page.css',
})
export class TemplatesPage {
  private readonly api = inject(TemplatesApi);
  protected readonly kind: TemplateKind =
    inject(ActivatedRoute).snapshot.data['kind'] === 'lesson' ? 'lesson' : 'slides';
  protected readonly text = TEXT[this.kind];

  protected readonly cards = toSignal(
    this.api.list(this.kind, true).pipe(
      switchMap((list) =>
        list.length
          ? forkJoin(
              list.map((template) =>
                this.api.example(this.kind, template.id, null).pipe(
                  map((example): Card => this.card(template, example.pages)),
                  catchError(() => of<Card>({ template, main: null, side: null })),
                ),
              ),
            )
          : of<Card[]>([]),
      ),
      catchError(() => of(null)),
    ),
  );
  protected readonly failed = computed(() => this.cards() === null);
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
