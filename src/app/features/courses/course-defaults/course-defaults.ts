import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

import { CoursesApi } from '../../../core/data/courses.api';
import { WizardApi } from '../../../core/data/wizard.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { toApiError } from '../../../core/http/api-error';
import {
  ChangeLevel,
  Course,
  CourseDefaults,
  CourseFont,
  DEFAULT_PICTURES,
  FigureMode,
  LessonTemplate,
  PageStyle,
  PictureSettings,
  SlidesFooter,
  SlidesLook,
} from '../../../core/models/course.model';
import { ColorCheck } from '../../../core/models/wizard.model';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { PictureOptions } from '../../../shared/ui/picture-options/picture-options';

const HEX = /^#[0-9a-f]{6}$/;

/** "8c1d40", " #8C1D40 " and "#8c1d40" all become "#8c1d40". Anything else is kept as typed. */
export function normalizeHex(value: string): string {
  const v = value.trim().toLowerCase();
  return v.startsWith('#') ? v : `#${v}`;
}

export function validColors(colors: readonly string[]): boolean {
  return colors.length === 4 && colors.every((c) => HEX.test(c));
}

/**
 * Every field filled in, so the page and the PATCH body never miss one. Courses saved
 * before AI pictures or lecture figures existed get the values the pipeline already uses.
 */
export function completeDefaults(d: CourseDefaults): CourseDefaults {
  return {
    ...d,
    lesson_figure_mode: d.lesson_figure_mode ?? d.figure_mode,
    slides_footer: d.slides_footer ?? 'number',
    slides_pictures: d.slides_pictures ?? DEFAULT_PICTURES,
    lesson_pictures: d.lesson_pictures ?? DEFAULT_PICTURES,
  };
}

/** Key order does not matter: the API may send keys in another order than the page sets them. */
export function sameSettings(
  a: { colors: readonly string[]; defaults: CourseDefaults },
  b: { colors: readonly string[]; defaults: CourseDefaults },
): boolean {
  const sorted = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(sorted)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
              .sort(([x], [y]) => x.localeCompare(y))
              .map(([k, v]) => [k, sorted(v)]),
          )
        : value;
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
}

interface Option<T extends string> {
  value: T;
  label: string;
  text: string;
}

/** Figma "Course defaults · CMPS 200": what new projects in a course start with. */
@Component({
  selector: 'ss-course-defaults',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, ChoiceCard, EmptyState, Icon, PictureOptions],
  templateUrl: './course-defaults.html',
  styleUrl: './course-defaults.css',
})
export class CourseDefaultsPage {
  /** Route parameter, bound by the router. */
  readonly id = input.required<string>();

  private readonly coursesApi = inject(CoursesApi);
  private readonly wizardApi = inject(WizardApi);
  private readonly workspace = inject(WorkspaceStore);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);
  private observer: IntersectionObserver | null = null;

  protected readonly course = signal<Course | null>(null);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly saving = signal(false);

  /** What the lecturer is editing. Colours are kept as typed until they are valid. */
  protected readonly colors = signal<string[]>([]);
  protected readonly defaults = signal<CourseDefaults | null>(null);
  protected readonly showPalettes = signal(false);
  /** The section in view, highlighted in the menu on the left. */
  protected readonly activeSection = signal('colours');

  protected readonly roles = ['Main', 'Second', 'Text', 'Background'];
  protected readonly sections = [
    { id: 'colours', label: 'Colours and font' },
    { id: 'slides', label: 'Slides' },
    { id: 'lecture', label: 'Interactive lecture' },
  ];
  protected readonly fonts: CourseFont[] = ['Inter', 'Plus Jakarta Sans', 'Source Serif 4'];
  protected readonly looks: { value: SlidesLook; label: string }[] = [
    { value: 'classic', label: 'Classic' },
    { value: 'modern', label: 'Modern' },
    { value: 'minimal', label: 'Minimal' },
  ];
  protected readonly templates: { value: LessonTemplate; label: string }[] = [
    { value: 'classic', label: 'Classic' },
    { value: 'cards', label: 'Cards' },
    { value: 'story', label: 'Story' },
  ];
  protected readonly levels: Option<ChangeLevel>[] = [
    { value: 'faithful', label: 'Faithful', text: 'Same content, clean look.' },
    { value: 'light', label: 'Light', text: 'Steps and two columns where they fit.' },
    { value: 'rich', label: 'Rich', text: 'Adds quizzes and more structure.' },
  ];
  protected readonly pageStyles: Option<PageStyle>[] = [
    { value: 'scroll', label: 'One scrolling page', text: 'Best for phones and reading at home.' },
    { value: 'slides', label: 'Slides', text: 'One screen at a time.' },
  ];
  /** The footer of every slide, written by SlideShift: the number on the right, the course on the left. */
  protected readonly footerOptions = computed<Option<SlidesFooter>[]>(() => [
    { value: 'number', label: 'Slide number', text: '3 / 17 on the right of every slide.' },
    {
      value: 'course',
      label: 'Course and slide number',
      text: `${this.course()?.code ?? 'Course'} · Chapter 1 on the left, 3 / 17 on the right.`,
    },
  ]);
  protected readonly figureOptions: Option<FigureMode>[] = [
    { value: 'keep', label: 'Keep as pictures', text: 'No extra cost.' },
    {
      value: 'rebuild',
      label: 'Rebuild as diagrams',
      text: 'Charts, equations and flows drawn again in your colours. One extra call per figure.',
    },
  ];

  protected readonly palettes = toSignal(this.wizardApi.palettes().pipe(catchError(() => of([]))), {
    initialValue: [],
  });

  protected readonly colorsValid = computed(() => validColors(this.colors()));

  /** The same readability rule the colour check uses on every slide. */
  protected readonly check = toSignal(
    toObservable(this.colors).pipe(
      map((colors) => colors.join(',')),
      distinctUntilChanged(),
      debounceTime(250),
      switchMap((joined) => {
        const colors = joined ? joined.split(',') : [];
        // A half typed colour has its own message in the page, so nothing is sent.
        if (!validColors(colors)) return of<ColorCheck | null>(null);
        return this.wizardApi.checkColors(colors).pipe(catchError(() => of(null)));
      }),
    ),
    { initialValue: null },
  );

  protected readonly dirty = computed(() => {
    const course = this.course();
    const defaults = this.defaults();
    if (!course || !defaults) return false;
    return !sameSettings(
      { colors: course.colors.map(normalizeHex), defaults: completeDefaults(course.defaults) },
      { colors: this.colors(), defaults },
    );
  });

  /** Unreadable colours would fail the colour check on every slide, so they block saving. */
  protected readonly canSave = computed(
    () => this.dirty() && this.colorsValid() && this.check()?.readable !== false && !this.saving(),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  protected set<K extends keyof CourseDefaults>(key: K, value: CourseDefaults[K]): void {
    this.defaults.update((d) => (d ? { ...d, [key]: value } : d));
  }

  protected setLevel(value: string): void {
    this.set('slides_change_level', value as ChangeLevel);
  }

  protected setFooter(value: string): void {
    this.set('slides_footer', value as SlidesFooter);
  }

  protected setSlidesFigures(value: string): void {
    this.set('figure_mode', value as FigureMode);
  }

  protected setLessonFigures(value: string): void {
    this.set('lesson_figure_mode', value as FigureMode);
  }

  protected setPageStyle(value: string): void {
    this.set('lesson_page_style', value as PageStyle);
  }

  protected setStructure(value: string): void {
    this.set('keep_slide_structure', value === 'keep');
  }

  protected setSlidesPictures(value: PictureSettings): void {
    this.set('slides_pictures', value);
  }

  protected setLessonPictures(value: PictureSettings): void {
    this.set('lesson_pictures', value);
  }

  protected setQuiz(event: Event): void {
    this.set('include_quiz', (event.target as HTMLInputElement).checked);
  }

  protected setColor(index: number, event: Event): void {
    const value = normalizeHex((event.target as HTMLInputElement).value);
    this.colors.update((colors) => colors.map((c, i) => (i === index ? value : c)));
  }

  protected usePalette(colors: string[]): void {
    this.colors.set(colors.map(normalizeHex));
  }

  protected samePalette(colors: string[]): boolean {
    return colors.map(normalizeHex).join() === this.colors().join();
  }

  protected isHex(color: string): boolean {
    return HEX.test(color);
  }

  /** The native colour picker needs a full #rrggbb, so a half typed value shows as black. */
  protected pickerValue(color: string): string {
    return HEX.test(color) ? color : '#000000';
  }

  /** In page links without changing the route (the app uses path based routing). */
  protected jump(event: Event, id: string): void {
    event.preventDefault();
    this.activeSection.set(id);
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  protected save(): void {
    const course = this.course();
    const defaults = this.defaults();
    if (!course || !defaults || !this.canSave()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.coursesApi.update(course.id, { colors: this.colors(), defaults }).subscribe({
      next: () => {
        this.saving.set(false);
        // The course switcher and the wizard read courses from the store.
        this.workspace.loadCourses();
        void this.router.navigate(['/courses', course.id]);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.saveError.set(toApiError(e).message);
      },
    });
  }

  /** The section crossing the upper part of the window is the one being read. */
  private watchSections(): void {
    if (this.observer || typeof IntersectionObserver === 'undefined') return;
    this.observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((e) => e.isIntersecting);
        if (seen) this.activeSection.set(seen.target.id);
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    for (const { id } of this.sections) {
      const section = document.getElementById(id);
      if (section) this.observer.observe(section);
    }
  }

  private load(id: string): void {
    this.coursesApi.get(id).subscribe({
      next: (course) => {
        this.course.set(course);
        this.colors.set(course.colors.map(normalizeHex));
        this.defaults.set(completeDefaults(course.defaults));
        this.title.setTitle(`Defaults · ${course.code} · SlideShift`);
        afterNextRender(() => this.watchSections(), { injector: this.injector });
        this.notFound.set(false);
        this.loadError.set(null);
      },
      error: (e: unknown) => {
        const err = toApiError(e);
        if (err.status === 404 || err.status === 422) this.notFound.set(true);
        else this.loadError.set(err.message);
      },
    });
  }
}
