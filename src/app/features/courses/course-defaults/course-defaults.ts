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
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from 'rxjs';

import { CoursesApi } from '../../../core/data/courses.api';
import { dataUrl } from '../../../core/data/profile-photo.store';
import { TemplatesApi } from '../../../core/data/templates.api';
import { WizardApi } from '../../../core/data/wizard.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { toApiError } from '../../../core/http/api-error';
import {
  ChangeLevel,
  Course,
  CourseDefaults,
  CourseFont,
  CreativeSettings,
  DEFAULT_CREATIVE,
  DEFAULT_PICTURES,
  FigureMode,
  PictureSettings,
  SlidesFooter,
  SlidesLogo,
} from '../../../core/models/course.model';
import { Template } from '../../../core/models/template.model';
import { ColorCheck } from '../../../core/models/wizard.model';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { ChoiceCard } from '../../../shared/ui/choice-card/choice-card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { PictureOptions } from '../../../shared/ui/picture-options/picture-options';
import { CreativeOptions } from '../../../shared/ui/creative-options/creative-options';
import { TemplateCarousel } from '../../../shared/ui/template-carousel/template-carousel';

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
    slides_logo: d.slides_logo ?? 'cover_footer',
    slides_pictures: d.slides_pictures ?? DEFAULT_PICTURES,
    lesson_pictures: d.lesson_pictures ?? DEFAULT_PICTURES,
    creative: { ...DEFAULT_CREATIVE, ...(d.creative ?? {}) },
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
  imports: [
    RouterLink,
    Alert,
    Button,
    ChoiceCard,
    CreativeOptions,
    EmptyState,
    Icon,
    PictureOptions,
    TemplateCarousel,
  ],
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
    { id: 'logo', label: 'Logo' },
    { id: 'slides', label: 'Slides' },
    { id: 'lecture', label: 'Interactive lecture' },
    { id: 'creative', label: 'Creative slides' },
  ];
  protected readonly fonts: CourseFont[] = ['Inter', 'Plus Jakarta Sans', 'Source Serif 4'];
  private readonly templatesApi = inject(TemplatesApi);
  /** The built in templates, from the same list as the Templates pages and the wizard. */
  protected readonly looks = toSignal(
    this.templatesApi.list('slides').pipe(catchError(() => of<Template[]>([]))),
    { initialValue: [] as Template[] },
  );
  protected readonly templates = toSignal(
    this.templatesApi.list('lesson').pipe(catchError(() => of<Template[]>([]))),
    { initialValue: [] as Template[] },
  );
  protected readonly levels: Option<ChangeLevel>[] = [
    { value: 'faithful', label: 'Faithful', text: 'Same content, clean look.' },
    { value: 'light', label: 'Light', text: 'Steps and two columns where they fit.' },
    { value: 'rich', label: 'Rich', text: 'Adds quizzes and more structure.' },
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
  /** Where SlideShift draws the logo on slides. A lecture always shows it above its title. */
  protected readonly logoOptions: Option<SlidesLogo>[] = [
    {
      value: 'cover_footer',
      label: 'Cover and footer',
      text: 'Big on the first slide, small in the footer of every other slide.',
    },
    { value: 'cover', label: 'Cover only', text: 'Big on the first slide only.' },
    { value: 'footer', label: 'Footer only', text: 'Small in the footer of every slide.' },
    { value: 'none', label: 'Not on slides', text: 'Lectures still show it above their title.' },
  ];
  /** The logo as shown now, as a data: address (the picture needs the sign in, so it is fetched). */
  protected readonly logoUrl = signal<string | null>(null);
  /** What is being done to the logo now ("Uploading the logo"), shown over it. */
  protected readonly logoWork = signal<string | null>(null);
  protected readonly logoError = signal<string | null>(null);
  protected readonly logoAccept = 'image/png,image/jpeg';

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
    // A new logo version is fetched again: uploaded, background removed or put back.
    effect(() => {
      const course = this.course();
      const version = course?.logo?.version ?? 0;
      untracked(() => this.loadLogo(course?.id ?? null, version));
    });
  }

  protected setLogoPlace(value: string): void {
    this.set('slides_logo', value as SlidesLogo);
  }

  protected pickLogo(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    const course = this.course();
    if (!file || !course) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.logoError.set('Choose a PNG or JPEG logo.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.logoError.set('The logo is larger than 2 MB.');
      return;
    }
    this.logoCall('Uploading the logo', this.coursesApi.setLogo(course.id, file));
  }

  protected toggleLogoBackground(): void {
    const course = this.course();
    if (!course?.logo) return;
    const remove = !course.logo.background_removed;
    this.logoCall(
      remove ? 'Removing the background' : 'Putting the background back',
      this.coursesApi.logoBackground(course.id, remove),
    );
  }

  protected deleteLogo(): void {
    const course = this.course();
    if (!course?.logo) return;
    this.logoCall('Removing the logo', this.coursesApi.removeLogo(course.id));
  }

  /** One logo request: the course comes back with its new logo, the page keeps unsaved edits. */
  private logoCall(label: string, call: Observable<Course>): void {
    this.logoWork.set(label);
    this.logoError.set(null);
    call.subscribe({
      next: (course) => {
        this.course.update((c) => (c ? { ...c, logo: course.logo ?? null } : course));
        this.logoWork.set(null);
      },
      error: (e: unknown) => {
        this.logoError.set(toApiError(e).message);
        this.logoWork.set(null);
      },
    });
  }

  private loadLogo(courseId: string | null, version: number): void {
    if (!courseId || !version) {
      this.showLogo(null);
      return;
    }
    this.coursesApi.logo(courseId).subscribe({
      next: (blob) => {
        // A data: address, as the page's security policy allows no blob: pictures.
        dataUrl(blob).then(
          (url) => {
            // An older answer that arrives late is dropped.
            if (this.course()?.logo?.version === version) this.showLogo(url);
          },
          () => this.showLogo(null),
        );
      },
      error: () => this.showLogo(null),
    });
  }

  private showLogo(url: string | null): void {
    this.logoUrl.set(url);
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

  protected setStructure(value: string): void {
    this.set('keep_slide_structure', value === 'keep');
  }

  protected setSlidesPictures(value: PictureSettings): void {
    this.set('slides_pictures', value);
  }

  protected setLessonPictures(value: PictureSettings): void {
    this.set('lesson_pictures', value);
  }

  protected setCreative(value: CreativeSettings): void {
    this.set('creative', value);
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
