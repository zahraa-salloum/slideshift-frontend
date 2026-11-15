import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { TemplatesApi } from '../../core/data/templates.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { TemplateExample, TemplateKind } from '../../core/models/template.model';
import { Alert } from '../../shared/ui/alert/alert';
import { DropdownOption, Dropdown } from '../../shared/ui/dropdown/dropdown';
import { ExampleFrame } from '../../shared/ui/example-frame/example-frame';
import { Logo } from '../../shared/ui/logo/logo';

const OWN_COLOURS = 'slideshift';
const HEX = /^#[0-9a-f]{6}$/i;
export const WIDTHS = { phone: 390, tablet: 768, desktop: 1280 } as const;
/** The screen each width is shown as: a laptop, a tablet and a phone held upright. */
export const HEIGHTS = { phone: 780, tablet: 1024, desktop: 720 } as const;
/** Room above the preview: the bar, the title row and a margin. */
const ABOVE_PX = 240;
export type Width = keyof typeof WIDTHS;

/** "#8b1a3a,#d4a055,#1f1f1f,#ffffff" from a link (the wizard passes its colours), or null. */
export function colorsFromQuery(value: string | null): string[] | null {
  const colors = (value ?? '').split(',').map((c) => c.trim());
  return colors.length === 4 && colors.every((c) => HEX.test(c)) ? colors : null;
}

/**
 * Figma "Slide template preview" and "Lesson template preview": the example content in this
 * template, made by the pipeline, in the colours the lecturer picks. A lecture is shown one
 * screen at a time, at phone, tablet or desktop width, and can be clicked through.
 */
@Component({
  selector: 'ss-template-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Dropdown, ExampleFrame, Logo],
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
  protected readonly back = this.kind === 'slides' ? '/templates/slides' : '/templates/lessons';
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

  /** Colours from the link (the wizard's own choice), else the selected course's, else ours. */
  private readonly linked = colorsFromQuery(this.route.snapshot.queryParamMap.get('colors'));
  protected readonly colourChoice = signal<string>(
    this.linked ? 'link' : (this.workspace.selectedCourseId() ?? OWN_COLOURS),
  );
  protected readonly width = signal<Width>('desktop');

  protected readonly colourOptions = computed<DropdownOption[]>(() => [
    ...(this.linked ? [{ value: 'link', label: 'Your project colours' }] : []),
    ...(this.workspace.courses() ?? []).map((c) => ({
      value: c.id,
      label: `${c.code} colours`,
      hint: c.name,
    })),
    { value: OWN_COLOURS, label: 'SlideShift colours' },
  ]);
  private readonly colors = computed<string[] | null>(() => {
    const choice = this.colourChoice();
    if (choice === 'link') return this.linked;
    return this.workspace.courses()?.find((c) => c.id === choice)?.colors ?? null;
  });

  private readonly loaded = toSignal(
    toObservable(this.colors).pipe(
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
  protected readonly loading = computed(() => this.loaded() == null);
  protected readonly failed = computed(() => this.loaded() === 'failed');

  /** The lecture runs as its own page, so its Previous and Next buttons move screen by screen. */
  protected readonly lessonUrl = computed(() => this.api.lessonPageUrl(this.id, this.colors()));

  constructor() {
    this.workspace.loadCourses();
  }
}
