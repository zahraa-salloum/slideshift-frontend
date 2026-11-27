import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, filter, map, of, startWith, switchMap } from 'rxjs';

import { TemplatesApi } from '../../core/data/templates.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { TemplateExample, TemplateKind } from '../../core/models/template.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { DropdownOption, Dropdown } from '../../shared/ui/dropdown/dropdown';
import { ExampleFrame } from '../../shared/ui/example-frame/example-frame';
import { Logo } from '../../shared/ui/logo/logo';
import { latestSpot } from '../../shared/utils/list-spot';

const OWN_COLOURS = 'slideshift';
const HEX = /^#[0-9a-f]{6}$/i;
export const WIDTHS = { phone: 390, tablet: 768, desktop: 1280 } as const;
/** The screen each width is shown as: a laptop, a tablet and a phone held upright. */
export const HEIGHTS = { phone: 780, tablet: 1024, desktop: 720 } as const;
/** Room above the preview: the bar, the title row and a margin. */
const ABOVE_PX = 240;
export type Width = keyof typeof WIDTHS;

/** Example pages that show a layout in another use, so they are not counted as layouts. */
export const NOT_LAYOUTS = new Set(['code', 'section']);

/** "#8b1a3a,#d4a055,#1f1f1f,#ffffff" from a link (the wizard passes its colours), or null. */
export function colorsFromQuery(value: string | null): string[] | null {
  const colors = (value ?? '').split(',').map((c) => c.trim());
  return colors.length === 4 && colors.every((c) => HEX.test(c)) ? colors : null;
}

/** The colours a preview opens in: the link's, else the template's saved palette, else the
 * selected course's, else SlideShift's (row 234). */
export function defaultColourChoice(
  linked: boolean,
  templateColors: readonly string[] | null | undefined,
  courseId: string | null,
): string {
  if (linked) return 'link';
  if (templateColors) return 'template';
  return courseId ?? OWN_COLOURS;
}

/**
 * Figma "Slide template preview" and "Lesson template preview": the example content in this
 * template, made by the pipeline, in the colours the lecturer picks. A lecture is shown one
 * screen at a time, at phone, tablet or desktop width, and can be clicked through.
 */
/** Close preview: the list the preview was opened from, or the kind's own list. */
export function backTo(kind: TemplateKind, id: string): string {
  const spot = latestSpot(`${kind}/${id}`);
  if (spot) return spot.url.split(/[?#]/)[0];
  return kind === 'slides' ? '/templates/slides' : '/templates/lessons';
}

@Component({
  selector: 'ss-template-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Dropdown, ExampleFrame, Logo],
  templateUrl: './template-preview.html',
  styleUrl: './template-preview.css',
})
export class TemplatePreview {
  private readonly api = inject(TemplatesApi);
  private readonly workspace = inject(WorkspaceStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly kind: TemplateKind =
    this.route.snapshot.data['kind'] === 'lesson' ? 'lesson' : 'slides';
  protected readonly id = this.route.snapshot.paramMap.get('id') ?? 'classic';
  /** Opened from the wizard or a course's settings, where the template is being chosen already. */
  protected readonly choosing = this.route.snapshot.queryParamMap.get('from') === 'choice';
  /** The list this preview was opened from, favourites included, which puts its card back (row 323). */
  protected readonly back = backTo(this.kind, this.id);
  protected readonly widths = Object.keys(WIDTHS) as Width[];
  protected readonly widthPx = WIDTHS;
  protected readonly heightPx = HEIGHTS;
  /**
   * The screen is scaled down until all of it fits in the window under the bar, as one screen of
   * the lecture would on that device: never wider than the device, never taller than the window.
   */
  protected readonly deviceWidth = computed(() => {
    const w = WIDTHS[this.width()];
    const h = HEIGHTS[this.width()];
    return `min(${w}px, calc((100dvh - ${ABOVE_PX}px) * ${w / h}))`;
  });

  /** Colours from the link (the wizard's own choice), else the template's saved palette, else the
   * selected course's, else ours. */
  private readonly linked = colorsFromQuery(this.route.snapshot.queryParamMap.get('colors'));
  /** The palette the admin saved with the template (row 232): undefined until the list is in. */
  private readonly templateColors = toSignal(
    this.api.list(this.kind).pipe(
      map((list) => list.find((t) => t.id === this.id)?.colors ?? null),
      catchError(() => of(null)),
    ),
  );
  /** Chosen in the dropdown; null until then, for the default above. */
  protected readonly picked = signal<string | null>(null);
  protected readonly colourChoice = computed(
    () =>
      this.picked() ??
      defaultColourChoice(!!this.linked, this.templateColors(), this.workspace.selectedCourseId()),
  );
  protected readonly width = signal<Width>('desktop');

  protected readonly colourOptions = computed<DropdownOption[]>(() => [
    ...(this.linked ? [{ value: 'link', label: 'Your project colours' }] : []),
    ...(this.templateColors() ? [{ value: 'template', label: 'Template colours' }] : []),
    ...(this.workspace.courses() ?? []).map((c) => ({
      value: c.id,
      label: `${c.code} colours`,
      hint: c.name,
    })),
    { value: OWN_COLOURS, label: 'SlideShift colours' },
  ]);
  private readonly colors = computed<string[] | null | undefined>(() => {
    const choice = this.colourChoice();
    if (choice === 'link') return this.linked;
    if (this.templateColors() === undefined && !this.picked()) return undefined; // the list first
    if (choice === 'template') return this.templateColors() ?? null;
    return this.workspace.courses()?.find((c) => c.id === choice)?.colors ?? null;
  });

  private readonly loaded = toSignal(
    toObservable(this.colors).pipe(
      filter((colors) => colors !== undefined),
      switchMap((colors) =>
        this.api.example(this.kind, this.id, colors).pipe(
          map((example): TemplateExample | 'failed' => example),
          catchError(() => of('failed' as const)),
          startWith(null),
        ),
      ),
    ),
  );
  /** The last example shown stays while the next one loads, so the page does not jump. */
  private last: TemplateExample | null = null;
  protected readonly example = computed(() => {
    const value = this.loaded();
    if (value && value !== 'failed') this.last = value;
    return this.last;
  });
  /** The layouts shown; the code panel example is a figure, not a layout of its own (row 271). */
  protected readonly layoutCount = computed(
    // The code panel and the section divider are not layouts of their own (row 289).
    () => this.example()?.pages?.filter((page) => !NOT_LAYOUTS.has(page.key)).length,
  );
  protected readonly loading = computed(() => this.loaded() == null);
  protected readonly failed = computed(() => this.loaded() === 'failed');

  /** The lecture runs as its own page, so its Previous and Next buttons move screen by screen. */
  protected readonly lessonUrl = computed(() =>
    this.api.lessonPageUrl(this.id, this.colors() ?? null),
  );

  constructor() {
    this.workspace.loadCourses();
  }
}
