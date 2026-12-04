import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

import { Course, DEFAULT_CREATIVE, DEFAULT_PICTURES } from '../../core/models/course.model';
import { MODE_LABEL, ProjectMode, makesSlides } from '../../core/models/project.model';
import { TemplateKind } from '../../core/models/template.model';
import {
  CreativeAiSettings,
  Deck,
  DEFAULT_GENERATION_CONFIG,
  SOURCE_ONLY_GENERATION_CONFIG,
  DIAGRAM_SLIDE_LAYOUTS,
  GenerationConfig,
  LessonAiSettings,
  LookSettings,
  ProjectCreate,
  SlidesAiSettings,
  VideoAiSettings,
} from '../../core/models/wizard.model';

export type StepId = 'mode' | 'upload' | 'slides' | 'look' | 'ai' | 'review';

export interface Step {
  id: StepId;
  label: string;
}

export const STEPS: Step[] = [
  { id: 'mode', label: 'Mode' },
  { id: 'upload', label: 'Upload' },
  { id: 'slides', label: 'Slides' },
  { id: 'look', label: 'Look' },
  { id: 'ai', label: 'AI options' },
  { id: 'review', label: 'Review' },
];

/** What worked best in the lab runs. "Use recommended settings" restores these. */
export const RECOMMENDED_SLIDES_AI: SlidesAiSettings = {
  change_level: 'light',
  layouts: [
    'title',
    'bullets',
    'steps',
    'two_column',
    'table',
    'callout',
    'cards',
    ...DIAGRAM_SLIDE_LAYOUTS,
  ],
  figure_mode: 'keep',
  pictures: DEFAULT_PICTURES,
  footer: 'number',
};

export const RECOMMENDED_LESSON_AI: LessonAiSettings = {
  structure: 'free',
  page_style: 'slides',
  components: [
    'text',
    'key_points',
    'reveal',
    'cards',
    'flip_cards',
    'tabs',
    'steps',
    'compare',
    'table',
    'quote',
    'callout',
    'figure',
  ],
  ai_explanations: false,
  figure_mode: 'keep',
  diagram_kinds: ['bar_chart', 'line_chart', 'equation', 'flow', 'code'],
  unverified: 'keep_original',
  show_original_button: true,
  pictures: DEFAULT_PICTURES,
};

export const RECOMMENDED_CREATIVE_AI: CreativeAiSettings = {
  ...DEFAULT_CREATIVE,
  layouts: [...RECOMMENDED_SLIDES_AI.layouts, 'key_point'],
  footer: 'number',
};

/** Video: the chapters stay empty until the Chapters step shows what code found in the deck. */
export const RECOMMENDED_VIDEO_AI: VideoAiSettings = {
  minutes: 6,
  explanations: true,
  questions: true,
  animation: 'illustrated',
  voice: 'edge_ava',
  mp4: false,
  online_art: true,
  visuals: 'balanced',
  ai_images: false,
  ai_image_limit: 10,
  spoken_words: true,
  evidence: true,
  chapters: [],
};

const MODES: ProjectMode[] = ['slides', 'pdf_slides', 'lesson', 'creative', 'video'];

const BRAND_COLORS = ['#0b6e85', '#4f9eaf', '#000000', '#ffffff'];
const STORAGE_KEY = 'ss_new_project';

interface Saved {
  mode: ProjectMode;
  courseId: string | null;
  title: string;
  consent: boolean;
  deck: Deck | null;
  selected: number[];
  look: LookSettings;
  slidesAi: SlidesAiSettings;
  lessonAi: LessonAiSettings;
  creativeAi: CreativeAiSettings;
  videoAi?: VideoAiSettings;
  generationConfig?: GenerationConfig;
  saveAsDefault: boolean;
  /** The failed project this wizard generates again, or null for a new project. */
  againOf: string | null;
  /** Generate again as a new project (the source did not fail, so its result stays). */
  againAsCopy?: boolean;
  /** The template a project was started from on its preview page (row 231). */
  fromTemplate?: StartTemplate | null;
}

/** A template chosen on its preview page: the project uses it, in the modes it can (row 231). */
export interface StartTemplate {
  kind: TemplateKind;
  id: string;
}

/**
 * The choices of the six wizard steps. Provided by the wizard route, so it lives exactly
 * as long as the wizard. Kept in sessionStorage so a reload does not lose an uploaded
 * deck; cleared when the project is created or the wizard is cancelled.
 */
const START_LOOK: LookSettings = {
  slides_look: 'classic',
  lesson_template: 'classic',
  color_source: 'slides',
  colors: BRAND_COLORS,
  font: 'Inter',
};

/**
 * Where the wizard keeps its draft. A course's defaults page shows the wizard's choices with a
 * store of its own and provides null, so it neither reads nor overwrites the wizard's draft.
 */
export const WIZARD_STORAGE = new InjectionToken<Storage | null>('wizard storage', {
  factory: () => inject(DOCUMENT).defaultView?.sessionStorage ?? null,
});

@Injectable()
export class WizardStore {
  private readonly storage = inject(WIZARD_STORAGE);

  readonly mode = signal<ProjectMode>('slides');
  readonly courseId = signal<string | null>(null);
  readonly title = signal('');
  readonly consent = signal(false);
  readonly deck = signal<Deck | null>(null);
  readonly selected = signal<ReadonlySet<number>>(new Set());
  readonly look = signal<LookSettings>(START_LOOK);
  readonly slidesAi = signal<SlidesAiSettings>(RECOMMENDED_SLIDES_AI);
  readonly lessonAi = signal<LessonAiSettings>(RECOMMENDED_LESSON_AI);
  readonly creativeAi = signal<CreativeAiSettings>(RECOMMENDED_CREATIVE_AI);
  readonly videoAi = signal<VideoAiSettings>(RECOMMENDED_VIDEO_AI);
  readonly generationConfig = signal<GenerationConfig>(SOURCE_ONLY_GENERATION_CONFIG);
  readonly saveAsDefault = signal(false);
  /** "Generate again": the failed project that gets the new run. Null: a new project. */
  readonly againOf = signal<string | null>(null);
  /** True: "Generate again" of a project that did not fail, made as a new project. */
  readonly againAsCopy = signal(false);
  /**
   * Started from a template's preview: the Look step has it chosen, and the modes that can not use
   * it are off (a slide template: no interactive lecture; a lesson template: only the lecture).
   * Cancelling or starting the project forgets it (reset), so the next one takes the course's.
   */
  readonly fromTemplate = signal<StartTemplate | null>(null);
  /** Set by the Look step from the readability check. Null while it is not known yet. */
  readonly colorsReadable = signal<boolean | null>(null);
  /**
   * A deck is being uploaded and read (about 40 seconds for a PowerPoint). Until the answer comes,
   * the wizard can not go on: leaving the Upload step drops the answer, and the project was made
   * with the deck from before (run "Chapter 1 - V5" used the V4 deck).
   */
  readonly uploading = signal(false);

  readonly selectedCount = computed(() => this.selected().size);
  /** PDF to slides: a full PDF page becomes several slides (backend split.py). */
  readonly pdfPages = computed(() => this.deck()?.kind === 'pdf' && this.mode() === 'pdf_slides');
  /** PDF to slides with a PowerPoint: refused, a PowerPoint slide stays one slide (Slides mode). */
  readonly pptxInPdfMode = computed(
    () => this.mode() === 'pdf_slides' && this.deck()?.kind === 'pptx',
  );
  /** About how many slides the chosen pages become: the page count, unless full PDF pages are split. */
  readonly expectedSlides = computed(() =>
    this.pdfPages()
      ? (this.deck()?.slides ?? [])
          .filter((s) => this.selected().has(s.number))
          .reduce((sum, s) => sum + (s.becomes ?? 1), 0)
      : this.selectedCount(),
  );
  /** "4 pages, about 10 slides" when full PDF pages are split, otherwise "4 slides". */
  readonly countText = computed(() => {
    const n = this.selectedCount();
    const slides = this.expectedSlides();
    if (this.pdfPages() && slides !== n) {
      return `${n} ${n === 1 ? 'page' : 'pages'}, about ${slides} slides`;
    }
    return `${n} ${n === 1 ? 'slide' : 'slides'}`;
  });
  readonly figureCount = computed(() =>
    (this.deck()?.slides ?? [])
      .filter((s) => this.selected().has(s.number))
      .reduce((sum, s) => sum + s.figures, 0),
  );
  readonly modeLabel = computed(() => MODE_LABEL[this.mode()]);
  /** Slides and creative slides: a slide template, fixed 16:9 slides, PDF or PowerPoint. */
  readonly slideBased = computed(() => makesSlides(this.mode()));

  /** The first step that still misses something, or null when everything is filled in. */
  readonly firstIncomplete = computed<StepId | null>(() => {
    if (
      this.uploading() ||
      !this.courseId() ||
      !this.title().trim() ||
      !this.deck() ||
      this.pptxInPdfMode() ||
      !this.consent()
    ) {
      return 'upload';
    }
    if (this.selectedCount() === 0) return 'slides';
    // Hard to read colours only warn: the lecturer may continue anyway.
    if (this.look().colors.length !== 4) return 'look';
    return null;
  });

  constructor() {
    this.restore();
  }

  /** Called when the lecturer picks a course: its defaults fill the next steps. */
  applyCourse(course: Course): void {
    this.courseId.set(course.id);
    const d = course.defaults;
    // The course's saved colours are the default, not the ones guessed from the slides (row 237).
    const own = course.colors?.length === 4;
    this.look.update((look) => ({
      ...look,
      slides_look: d.slides_look,
      lesson_template: d.lesson_template,
      font: d.font,
      color_source: own ? 'course' : look.color_source,
      colors: own ? course.colors : look.colors,
    }));
    this.slidesAi.update((ai) => ({
      ...ai,
      change_level: 'light', // How much may change is no longer offered
      figure_mode: d.figure_mode,
      pictures: d.slides_pictures ?? DEFAULT_PICTURES,
      footer: d.slides_footer ?? 'number',
      layouts: d.slides_layouts?.length ? d.slides_layouts : ai.layouts,
    }));
    this.lessonAi.update((ai) => ({
      ...ai,
      structure: 'free', // the AI always regroups the slides
      page_style: 'slides',
      figure_mode: d.lesson_figure_mode ?? d.figure_mode,
      pictures: d.lesson_pictures ?? DEFAULT_PICTURES,
      components: d.lesson_components?.length ? d.lesson_components : ai.components,
      ai_explanations: false, // AI written text is no longer offered
      diagram_kinds: d.lesson_diagram_kinds ?? ai.diagram_kinds,
      unverified: d.lesson_unverified ?? ai.unverified,
      show_original_button: d.lesson_show_original ?? ai.show_original_button,
    }));
    this.creativeAi.update((ai) => ({
      ...ai,
      ...(d.creative ?? DEFAULT_CREATIVE),
      // Creative slides always add pictures: a course saved with none starts at the usual number.
      pictures: d.creative?.pictures || DEFAULT_CREATIVE.pictures,
      footer: d.slides_footer ?? 'number',
      layouts: d.creative_layouts?.length ? d.creative_layouts : ai.layouts,
      own_pictures: 'drop', // a course saved with them kept leaves them out now
    }));
    this.useTemplate();
    this.save();
  }

  /**
   * Fill every step with the choices a project was made with. `asCopy`: the project did not fail,
   * so the new run becomes a new project and the old result and its edits stay.
   */
  loadAgain(projectId: string, setup: ProjectCreate, deck: Deck, asCopy = false): void {
    this.againOf.set(projectId);
    this.againAsCopy.set(asCopy);
    this.mode.set(setup.mode);
    this.generationConfig.set(setup.generation_config ?? SOURCE_ONLY_GENERATION_CONFIG);
    this.courseId.set(setup.course_id);
    this.title.set(setup.title);
    this.consent.set(true); // given when this deck was uploaded
    this.deck.set(deck);
    this.selected.set(new Set(setup.slides));
    this.look.set({ ...this.look(), ...setup.look });
    this.slidesAi.set({ ...this.slidesAi(), ...setup.slides_ai });
    this.lessonAi.set({ ...this.lessonAi(), ...setup.lesson_ai, page_style: 'slides' });
    if (setup.creative_ai) this.creativeAi.set({ ...this.creativeAi(), ...setup.creative_ai });
    if (setup.video_ai) this.videoAi.set({ ...this.videoAi(), ...setup.video_ai });
    this.saveAsDefault.set(false);
    this.save();
  }

  /**
   * Back to an empty wizard (a saved draft of another project is dropped). The route keeps this
   * store for the whole visit, so a project started a moment ago left its deck, slides and title
   * in the next New project (row 218): starting or cancelling resets it. The look and AI choices
   * start again too, and the course defaults fill them once a course is chosen.
   */
  reset(): void {
    this.clear();
    this.againOf.set(null);
    this.againAsCopy.set(false);
    this.mode.set('slides');
    this.generationConfig.set(SOURCE_ONLY_GENERATION_CONFIG);
    this.courseId.set(null);
    this.title.set('');
    this.consent.set(false);
    this.deck.set(null);
    this.selected.set(new Set());
    this.look.set(START_LOOK);
    this.slidesAi.set(RECOMMENDED_SLIDES_AI);
    this.lessonAi.set(RECOMMENDED_LESSON_AI);
    this.creativeAi.set(RECOMMENDED_CREATIVE_AI);
    this.videoAi.set(RECOMMENDED_VIDEO_AI);
    this.saveAsDefault.set(false);
    this.colorsReadable.set(null);
    this.fromTemplate.set(null);
  }

  private pdfSlidesGenerationConfig(): GenerationConfig {
    const config = this.generationConfig();
    const academic = config.academic ?? SOURCE_ONLY_GENERATION_CONFIG.academic!;
    return {
      ...config,
      academic: {
        ...academic,
        external_evidence_retrieval: false,
        manual_evidence_retrieval: academic.verification_level !== 'source_only',
      },
    };
  }

  setDeck(deck: Deck | null): void {
    this.deck.set(deck);
    // Chapters belong to one deck: a new deck finds its own in the Chapters step.
    this.videoAi.update((ai) => ({ ...ai, chapters: [] }));
    this.selected.set(new Set(deck?.slides.map((s) => s.number) ?? []));
    if (deck && this.look().color_source === 'slides' && deck.suggested_colors.length === 4) {
      this.look.update((look) => ({ ...look, colors: deck.suggested_colors }));
    }
    if (deck && !this.title().trim()) this.title.set(titleFromFile(deck.original_name));
    this.save();
  }

  toggleSlide(number: number, on: boolean): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (on) next.add(number);
      else next.delete(number);
      return next;
    });
    this.save();
  }

  selectAll(on: boolean): void {
    this.selected.set(new Set(on ? (this.deck()?.slides.map((s) => s.number) ?? []) : []));
    this.save();
  }

  request(): ProjectCreate {
    const deck = this.deck();
    const courseId = this.courseId();
    if (!deck || !courseId) throw new Error('The wizard is not complete.');
    return {
      course_id: courseId,
      deck_id: deck.id,
      title: this.title().trim(),
      mode: this.mode(),
      slides: [...this.selected()].sort((a, b) => a - b),
      look: this.look(),
      // PDF to Slides has no figure or picture choice of its own: Visual control decides, source figures are kept.
      slides_ai:
        this.mode() === 'pdf_slides'
          ? { ...this.slidesAi(), figure_mode: 'keep', pictures: DEFAULT_PICTURES }
          : this.slidesAi(),
      lesson_ai: this.lessonAi(),
      creative_ai: this.creativeAi(),
      video_ai: this.videoAi(),
      generation_config:
        this.mode() === 'pdf_slides' ? this.pdfSlidesGenerationConfig() : DEFAULT_GENERATION_CONFIG,
      save_as_course_default: this.saveAsDefault(),
    };
  }

  private withoutToken(deck: Deck | null): Deck | null {
    return deck ? { ...deck, picture_token: undefined } : null;
  }

  save(): void {
    const saved: Saved = {
      mode: this.mode(),
      courseId: this.courseId(),
      title: this.title(),
      consent: this.consent(),
      // The picture token is left out: it is short lived, and the slides step asks again.
      deck: this.withoutToken(this.deck()),
      selected: [...this.selected()],
      look: this.look(),
      slidesAi: this.slidesAi(),
      lessonAi: this.lessonAi(),
      creativeAi: this.creativeAi(),
      videoAi: this.videoAi(),
      generationConfig: this.generationConfig(),
      saveAsDefault: this.saveAsDefault(),
      againOf: this.againOf(),
      againAsCopy: this.againAsCopy(),
      fromTemplate: this.fromTemplate(),
    };
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* storage blocked: the wizard still works, it just does not survive a reload */
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(STORAGE_KEY);
    } catch {
      /* nothing to clear */
    }
  }

  private restore(): void {
    let saved: Partial<Saved> | null;
    try {
      saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null;
    } catch {
      return; // damaged saved state: start fresh
    }
    if (!saved) return;
    if (saved.mode && MODES.includes(saved.mode)) this.mode.set(saved.mode);
    if (typeof saved.courseId === 'string') this.courseId.set(saved.courseId);
    if (typeof saved.title === 'string') this.title.set(saved.title);
    this.consent.set(saved.consent === true);
    if (saved.deck) this.deck.set(saved.deck);
    if (Array.isArray(saved.selected)) this.selected.set(new Set(saved.selected));
    if (saved.look) this.look.set({ ...this.look(), ...saved.look });
    if (saved.slidesAi) this.slidesAi.set({ ...this.slidesAi(), ...saved.slidesAi });
    // A lecture is always slides now: a draft saved as a scrolling page becomes slides too.
    if (saved.lessonAi)
      this.lessonAi.set({ ...this.lessonAi(), ...saved.lessonAi, page_style: 'slides' });
    if (saved.creativeAi) this.creativeAi.set({ ...this.creativeAi(), ...saved.creativeAi });
    if (saved.videoAi) this.videoAi.set({ ...this.videoAi(), ...saved.videoAi });
    if (saved.generationConfig) {
      this.generationConfig.set({
        presentation: {
          ...DEFAULT_GENERATION_CONFIG.presentation,
          ...saved.generationConfig.presentation,
        },
        visualization: {
          ...DEFAULT_GENERATION_CONFIG.visualization,
          ...saved.generationConfig.visualization,
        },
        // The branding switch is gone from step 5: a draft saved with it off still gets the course logo.
        output: {
          ...DEFAULT_GENERATION_CONFIG.output,
          ...saved.generationConfig.output,
          institutional_branding: true,
        },
        academic: saved.generationConfig.academic ?? SOURCE_ONLY_GENERATION_CONFIG.academic,
        plan_action: saved.generationConfig.plan_action ?? 'accept',
      });
    }
    this.saveAsDefault.set(saved.saveAsDefault === true);
    this.againOf.set(typeof saved.againOf === 'string' ? saved.againOf : null);
    this.againAsCopy.set(saved.againAsCopy === true);
    const from = saved.fromTemplate;
    this.fromTemplate.set(
      from && (from.kind === 'slides' || from.kind === 'lesson') && typeof from.id === 'string'
        ? { kind: from.kind, id: from.id }
        : null,
    );
  }

  /** Start a new project from a template's preview page (row 231). */
  startFrom(template: StartTemplate): void {
    this.reset();
    this.fromTemplate.set(template);
    if (template.kind === 'lesson') this.mode.set('lesson');
    this.useTemplate();
    this.save();
  }

  /** Whether a mode can be made from the template the project started from. */
  modeAllowed(mode: ProjectMode): boolean {
    const from = this.fromTemplate();
    if (!from) return true;
    return from.kind === 'lesson'
      ? mode === 'lesson'
      : mode === 'slides' || mode === 'pdf_slides' || mode === 'creative';
  }

  /** The template the project started from, in place of the course's. */
  private useTemplate(): void {
    const from = this.fromTemplate();
    if (!from) return;
    this.look.update((look) =>
      from.kind === 'slides'
        ? { ...look, slides_look: from.id }
        : { ...look, lesson_template: from.id },
    );
  }
}

/** "ch01_intro-to-algorithms.pptx" becomes "Ch01 intro to algorithms". */
export function titleFromFile(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 200) || 'New project';
}
