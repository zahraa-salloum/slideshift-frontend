import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { WizardApi } from '../../../core/data/wizard.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { CourseFont, SlidesFooter, SlidesLogo } from '../../../core/models/course.model';
import { Template } from '../../../core/models/template.model';
import { ColorCheck, ColorSource } from '../../../core/models/wizard.model';
import { Button } from '../../../shared/ui/button/button';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { ExampleFrame } from '../../../shared/ui/example-frame/example-frame';
import { TemplateCarousel } from '../../../shared/ui/template-carousel/template-carousel';
import { FontPicker } from '../../../shared/ui/font-picker/font-picker';
import { Icon } from '../../../shared/ui/icon/icon';
import { WizardStore } from '../wizard.store';

const HEX = /^#[0-9a-f]{6}$/i;
const ROLE_NAMES = ['Main', 'Second', 'Text', 'Background'];
const LOGO_PLACE: Record<SlidesLogo, string> = {
  cover_footer: 'big on the first slide, small in the footer of every other slide',
  cover_top_right: 'big on the first slide, small at the top right of every other slide',
  top_right: 'small at the top right of every slide',
  cover: 'big on the first slide only',
  footer: 'small in the footer of every slide',
  none: 'not on the slides',
};

/** Step 4: slide look or lesson template, the four locked colours and the font. */
@Component({
  selector: 'ss-look-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, FontPicker, RouterLink, ChoiceCard, ExampleFrame, Icon, TemplateCarousel],
  templateUrl: './look-step.html',
  styleUrls: ['./step.css', './look-step.css'],
})
export class LookStep {
  protected readonly store = inject(WizardStore);
  private readonly api = inject(WizardApi);
  private readonly workspace = inject(WorkspaceStore);

  protected readonly roles = ROLE_NAMES;
  protected readonly palettes = toSignal(this.api.palettes().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly custom = signal<string[]>([...this.store.look().colors]);

  private readonly templatesApi = inject(TemplatesApi);
  /** The built in templates, from the same list as the Templates pages. */
  protected readonly looks = toSignal(
    this.templatesApi.list('slides').pipe(catchError(() => of<Template[]>([]))),
    { initialValue: [] as Template[] },
  );
  protected readonly templates = toSignal(
    this.templatesApi.list('lesson').pipe(catchError(() => of<Template[]>([]))),
    { initialValue: [] as Template[] },
  );
  /**
   * The example beside the choices: a real page from the pipeline in the chosen template and
   * colours (the cover of the example deck or lecture), made again when either changes.
   */
  protected readonly example = toSignal(
    toObservable(
      computed(() => {
        const look = this.store.look();
        const slides = this.store.slideBased();
        const id = slides ? look.slides_look : look.lesson_template;
        return `${slides ? 'slides' : 'lesson'}|${id}|${look.colors.join(',')}|${look.font}`;
      }),
    ).pipe(
      distinctUntilChanged(),
      debounceTime(300),
      switchMap((key) => {
        const [kind, id, joined, font] = key.split('|');
        const colors = joined.split(',');
        const valid = colors.length === 4 && colors.every((c) => HEX.test(c));
        return this.templatesApi
          .example(kind === 'slides' ? 'slides' : 'lesson', id, valid ? colors : null, font)
          .pipe(
            // The first page of the example, the cover, as the deck or lecture opens (row 237).
            map((ex) => ex.pages[0]),
            catchError(() => of(undefined)),
          );
      }),
    ),
  );

  /** Preview link: the template's examples in the colours chosen here, in a new tab. */
  protected previewQuery(): Record<string, string> {
    // Opened while choosing: the preview leaves out Start a project with this template (row 231).
    return { colors: this.store.look().colors.join(','), from: 'choice' };
  }

  protected readonly course = computed(
    () => this.workspace.courses()?.find((c) => c.id === this.store.courseId()) ?? null,
  );
  protected readonly colors = computed(() => this.store.look().colors);

  /** Readability check from the API, the same rule the colour check uses on every slide. */
  protected readonly check = toSignal(
    toObservable(this.colors).pipe(
      map((colors) => colors.join(',')),
      distinctUntilChanged(),
      debounceTime(250),
      switchMap((joined) => {
        const colors = joined.split(',');
        if (colors.length !== 4 || !colors.every((c) => HEX.test(c))) {
          return of<ColorCheck>({ readable: false, problems: ['Use four colours like #0b6e85.'] });
        }
        return this.api.checkColors(colors).pipe(catchError(() => of(null)));
      }),
    ),
    { initialValue: null },
  );

  constructor() {
    effect(() => this.store.save());
    // Hard to read colours keep their warning, and Continue becomes "Continue anyway".
    effect(() => {
      const result = this.check();
      this.store.colorsReadable.set(result ? result.readable : null);
    });
  }

  protected setLook(value: string): void {
    this.store.look.update((look) => ({ ...look, slides_look: value }));
  }

  protected readonly suggestedLessonLook = computed(() => {
    if (this.store.mode() !== 'lesson' || !this.store.selectedCount()) return null;
    const selected = this.store.selected();
    const technical = this.store.deck()?.slides.some(
      (slide) =>
        selected.has(slide.number) &&
        (slide.figures > 0 || /\b(equations?|derivations?|circuits?|worked examples?)\b/i.test(slide.title)),
    );
    const template = technical ? 'classic' : 'studio';
    const font: CourseFont = technical ? 'Inter' : 'Source Sans 3';
    return {
      template,
      font,
      label: technical ? 'Classic with Inter' : 'Studio with Source Sans 3',
      reason: technical
        ? 'A simple layout for diagrams and worked examples.'
        : 'Clear headings for a lecture organised around concepts.',
    };
  });

  protected applySuggestedLessonLook(template: string, font: CourseFont): void {
    this.store.look.update((look) => ({ ...look, lesson_template: template, font }));
  }

  protected setTemplate(value: string): void {
    this.store.look.update((look) => ({ ...look, lesson_template: value }));
  }

  /** The footer every slide gets, as in Course defaults. Written by SlideShift, never the AI. */
  protected readonly footers: { value: SlidesFooter; label: string; text: string }[] = [
    { value: 'number', label: 'Slide number', text: '3 / 17 on the right of every slide.' },
    {
      value: 'course',
      label: 'Course and slide number',
      text: 'The course and this project on the left, 3 / 17 on the right.',
    },
  ];
  /** "CMPS 200 · Chapter 1", as the left of the footer will read. */
  protected readonly footerLine = computed(
    () => `${this.course()?.code ?? 'Course'} · ${this.store.title().trim() || 'Project'}`,
  );

  /** The footer chosen for the mode being made (slides, or creative slides). */
  protected readonly chosenFooter = computed(() =>
    this.store.mode() === 'creative'
      ? this.store.creativeAi().footer
      : this.store.slidesAi().footer,
  );

  /** Where the course logo goes on slides, as set in Course defaults. Null: the course has none. */
  protected readonly logoPlace = computed(() => {
    const course = this.course();
    if (!course?.logo) return null;
    return LOGO_PLACE[course.defaults.slides_logo ?? 'cover_footer'];
  });

  protected setFooter(value: string): void {
    const footer = value as SlidesFooter;
    if (this.store.mode() === 'creative') this.store.creativeAi.update((ai) => ({ ...ai, footer }));
    else this.store.slidesAi.update((ai) => ({ ...ai, footer }));
  }

  protected setFont(font: CourseFont): void {
    this.store.look.update((look) => ({ ...look, font }));
  }

  protected setSource(source: string): void {
    const colors = this.colorsFor(source as ColorSource);
    this.store.look.update((look) => ({
      ...look,
      color_source: source as ColorSource,
      colors: colors ?? look.colors,
    }));
  }

  protected usePalette(colors: string[]): void {
    this.store.look.update((look) => ({ ...look, color_source: 'palette', colors }));
  }

  protected setCustom(index: number, event: Event): void {
    const value = (event.target as HTMLInputElement).value.trim().toLowerCase();
    const next = [...this.custom()];
    next[index] = value.startsWith('#') ? value : `#${value}`;
    this.custom.set(next);
    if (next.every((c) => HEX.test(c))) {
      this.store.look.update((look) => ({ ...look, color_source: 'custom', colors: next }));
    }
  }

  protected samePalette(colors: string[]): boolean {
    return colors.join() === this.colors().join();
  }

  private colorsFor(source: ColorSource): string[] | null {
    if (source === 'slides') return this.store.deck()?.suggested_colors ?? null;
    if (source === 'course') return this.course()?.colors ?? null;
    if (source === 'custom') return this.custom();
    return this.palettes()[0]?.colors ?? null;
  }
}
