import { ProjectMode } from './project.model';
import {
  CourseFont,
  CreativeSettings,
  LessonTemplate,
  PageStyle,
  PictureSettings,
  SlidesFooter,
  SlidesLogo,
  SlidesLook,
} from './course.model';
import { Project } from './project.model';

export type ChangeLevel = 'faithful' | 'light' | 'rich';
export type FigureMode = 'keep' | 'rebuild';
export type ColorSource = 'slides' | 'course' | 'palette' | 'custom';
export const DIAGRAM_SLIDE_LAYOUTS = [
  'process',
  'cycle',
  'hub',
  'pyramid',
  'timeline',
  'matrix',
  'blocks',
  'hexagons',
] as const;

export type SlideLayout =
  | 'title'
  | 'bullets'
  | 'steps'
  | 'two_column'
  | 'table'
  | 'callout'
  | 'quiz'
  | 'cards'
  | 'key_point'
  | (typeof DIAGRAM_SLIDE_LAYOUTS)[number];
export type LessonComponent =
  | 'text'
  | 'key_points'
  | 'reveal'
  | 'cards'
  | 'flip_cards'
  | 'tabs'
  | 'steps'
  | 'compare'
  | 'table'
  | 'quote'
  | 'callout'
  | 'figure'
  | 'quiz';
export type DiagramKind =
  'bar_chart' | 'line_chart' | 'equation' | 'flow' | 'function_plot' | 'code';

export interface DeckSlide {
  number: number;
  title: string;
  has_text: boolean;
  figures: number;
  /** About how many slides this page becomes in Slides mode: a full PDF page is split (1 when not). */
  becomes?: number;
}

export interface Deck {
  id: string;
  original_name: string;
  kind: 'pdf' | 'pptx';
  size_bytes: number;
  slide_count: number;
  slides: DeckSlide[];
  warnings: string[];
  /** main, second, text, background */
  suggested_colors: string[];
  created_at: string;
  /** Opens the slide pictures for 30 minutes (an <img> can not send the login). Not saved. */
  picture_token?: string;
}

export interface Palette {
  name: string;
  colors: string[];
}

export interface ColorCheck {
  readable: boolean;
  problems: string[];
}

export interface LookSettings {
  logo_place?: SlidesLogo | null;
  slides_look: SlidesLook;
  lesson_template: LessonTemplate;
  color_source: ColorSource;
  colors: string[];
  font: CourseFont;
}

export interface SlidesAiSettings {
  change_level: ChangeLevel;
  layouts: SlideLayout[];
  figure_mode: FigureMode;
  pictures: PictureSettings;
  footer: SlidesFooter;
}

export interface LessonAiSettings {
  structure: 'free' | 'keep';
  /** Always 'slides': an interactive lecture is shown one screen at a time. */
  page_style: PageStyle;
  components: LessonComponent[];
  ai_explanations: boolean;
  figure_mode: FigureMode;
  diagram_kinds: DiagramKind[];
  unverified: 'keep_original' | 'show_with_warning';
  show_original_button: boolean;
  pictures: PictureSettings;
}

export interface CreativeAiSettings extends CreativeSettings {
  layouts: SlideLayout[];
  footer: SlidesFooter;
}

/** One chapter of a book in Video mode: a title and a page range. */
export interface VideoChapter {
  title: string;
  first: number;
  last: number;
}

export interface VideoAiSettings {
  /** The longest video for one chapter. */
  minutes: number;
  /** The voice may add short explanations in its own words, labelled AI added. */
  explanations: boolean;
  /** Quiz questions pause the video until the student answers. */
  questions: boolean;
  animation: 'model' | 'code' | 'illustrated';
  voice?: 'worker' | 'edge' | 'edge_ava' | 'edge_emma' | 'edge_brian';
  mp4?: boolean | null;
  online_art?: boolean;
  /** How many beats show a picture or diagram (illustrated only). */
  visuals?: 'few' | 'balanced' | 'many';
  /** An image model draws pictures for beats that have none, captioned and approved by the lecturer. */
  ai_images?: boolean;
  /** At most this many AI images per chapter. */
  ai_image_limit?: number;
  /** The voice says symbols in words ("the base to emitter voltage" for v_BE). One small model call. */
  spoken_words?: boolean;
  evidence?: boolean;
  chapters: VideoChapter[];
}

/** The chapters found by code in an uploaded deck. */
export interface DetectedChapters {
  /** minutes: estimated from the chapter's words; split: a longer chapter cut into parts. */
  chapters: (VideoChapter & { number: number; minutes?: number; split?: boolean })[];
  found_by: 'bookmarks' | 'titles' | 'blocks';
  /** The longest video and the most videos one project makes. */
  max_minutes?: number;
  max_videos?: number;
}

export type ControlMode = 'smart_auto' | 'ai_assisted_custom' | 'manual';
export type PresentationMode =
  | 'smart_auto'
  | 'academic_lecture'
  | 'problem_solving'
  | 'concept_explainer'
  | 'exam_revision'
  | 'visual_learning'
  | 'storytelling'
  | 'interactive_learning';
export type AudienceLevel = 'auto' | 'school' | 'undergraduate' | 'graduate' | 'general';
export type DetailLevel = 'auto' | 'concise' | 'balanced' | 'comprehensive';
export type VisualMode = 'smart_auto' | 'custom' | 'source_only' | 'none';
export type VisualDensity = 'adaptive' | 'minimal' | 'balanced' | 'visual_rich';
export type VisualCategory =
  | 'scientific_diagrams'
  | 'charts'
  | 'anatomical_illustrations'
  | 'mathematical_geometry'
  | 'flowcharts'
  | 'timelines'
  | 'comparisons'
  | 'concept_maps'
  | 'educational_illustrations'
  | 'progressive_explanations'
  | 'structured_tables';

export const ALL_VISUAL_CATEGORIES: readonly { id: VisualCategory; label: string }[] = [
  { id: 'scientific_diagrams', label: 'Scientific Diagrams' },
  { id: 'charts', label: 'Charts & Distributions' },
  { id: 'anatomical_illustrations', label: 'Anatomical Illustrations' },
  { id: 'mathematical_geometry', label: 'Mathematical Geometry' },
  { id: 'flowcharts', label: 'Flowcharts & Processes' },
  { id: 'timelines', label: 'Timelines' },
  { id: 'comparisons', label: 'Comparisons' },
  { id: 'concept_maps', label: 'Concept Maps' },
  { id: 'educational_illustrations', label: 'Educational Illustrations' },
  { id: 'progressive_explanations', label: 'Progressive Explanations' },
  { id: 'structured_tables', label: 'Structured Tables' },
];

export type VerificationLevel = 'source_only' | 'smart_academic' | 'deep_scientific';

export interface AcademicVerificationConfig {
  verification_level: VerificationLevel;
  scientific_factual_verification: boolean;
  mathematical_equation_verification: boolean;
  scientific_constants_units: boolean;
  scientific_illustration_verification: boolean;
  outdated_information_detection: boolean;
  external_evidence_retrieval: boolean;
  manual_evidence_retrieval?: boolean;
  supplementary_explanations: boolean;
  additional_examples: boolean;
  research_enrichment: boolean;
}

export interface GenerationConfig {
  presentation: {
    control_mode: ControlMode;
    presentation_mode: PresentationMode;
    audience_level: AudienceLevel;
    detail_level: DetailLevel;
    target_slide_count: number | null;
    teaching_sequence: string[];
  };
  visualization: {
    visual_mode: VisualMode;
    allowed_categories: VisualCategory[];
    visual_density: VisualDensity;
  };
  output: {
    institutional_branding: boolean;
    export_format: 'both' | 'pptx' | 'pdf';
    export_profile?: 'universal' | 'native_powerpoint' | 'perfect_fidelity';
    editable_equations: boolean;
    editable_charts_diagrams: boolean;
    speaker_notes: boolean;
    knowledge_checks: boolean;
    progressive_reveals: boolean;
  };
  academic?: AcademicVerificationConfig;
  plan_action: 'accept' | 'edit' | 'bypass';
}

export const DEFAULT_ACADEMIC_CONFIG: AcademicVerificationConfig = {
  verification_level: 'smart_academic',
  scientific_factual_verification: true,
  mathematical_equation_verification: true,
  scientific_constants_units: true,
  scientific_illustration_verification: true,
  outdated_information_detection: true,
  external_evidence_retrieval: true,
  supplementary_explanations: false,
  additional_examples: false,
  research_enrichment: false,
};

export const DEFAULT_GENERATION_CONFIG: GenerationConfig = {
  presentation: {
    control_mode: 'smart_auto',
    presentation_mode: 'smart_auto',
    audience_level: 'auto',
    detail_level: 'auto',
    target_slide_count: null,
    teaching_sequence: [],
  },
  visualization: {
    visual_mode: 'smart_auto',
    allowed_categories: ALL_VISUAL_CATEGORIES.map((c) => c.id),
    visual_density: 'adaptive',
  },
  output: {
    // The course logo on PDF to Slides (Razan, 2 December 2026); the course's logo place "none" still leaves it out.
    institutional_branding: true,
    export_format: 'both',
    export_profile: 'universal',
    editable_equations: false,
    editable_charts_diagrams: true,
    speaker_notes: true,
    knowledge_checks: false,
    progressive_reveals: false,
  },
  academic: { ...DEFAULT_ACADEMIC_CONFIG },
  plan_action: 'accept',
};

export interface ProposedPlan {
  detected_subject: string;
  subject_label: string;
  document_archetype: string;
  recommended_mode: PresentationMode;
  recommended_mode_label: string;
  suggested_audience: AudienceLevel;
  suggested_detail: DetailLevel;
  estimated_slide_count: number;
  proposed_teaching_sequence: string[];
  visualization_opportunities: {
    slide: number;
    title: string;
    semantic_type: string;
    category: VisualCategory;
    reason: string;
  }[];
  recommended_visual_types: VisualCategory[];
  preserved_source_figures_count: number;
}

export const SOURCE_ONLY_GENERATION_CONFIG: GenerationConfig = {
  ...DEFAULT_GENERATION_CONFIG,
  visualization: { visual_mode: 'source_only', allowed_categories: [], visual_density: 'minimal' },
  academic: {
    ...DEFAULT_ACADEMIC_CONFIG,
    verification_level: 'source_only',
    external_evidence_retrieval: false,
  },
};

export interface ProjectCreate {
  course_id: string;
  deck_id: string;
  title: string;
  mode: ProjectMode;
  slides: number[];
  look: LookSettings;
  slides_ai: SlidesAiSettings;
  lesson_ai: LessonAiSettings;
  /** Missing on projects made before creative slides existed. */
  creative_ai?: CreativeAiSettings;
  /** Missing on projects made before Video mode existed. */
  video_ai?: VideoAiSettings;
  /** Phase 2.0: centralized intelligent generation controls (defaults to Smart Auto). */
  generation_config?: GenerationConfig;
  save_as_course_default: boolean;
}

export interface ProjectCreated {
  project: Project;
  run_id: string;
}

export interface Estimate {
  calls: number;
  slides_per_call: number;
  max_repairs_per_call: number;
  extra_figure_calls: number;
  low_usd: string;
  high_usd: string;
  /** AI pictures: at most one image call per figure, and what they cost. */
  picture_calls: number;
  picture_usd: string;
}

export type RunStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
/** planned: a slide of a lecture part already planned, checked when the parts are joined. */
export type SlideState = 'waiting' | 'working' | 'planned' | 'pass' | 'review' | 'fail';

export interface Run {
  id: string;
  project_id: string;
  status: RunStatus;
  done: number;
  total: number;
  message: string;
  slides: { number: number; state: SlideState }[];
  passed: number;
  review: number;
  failed: number;
  cost_usd: string;
  error: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  /** AI pictures are made at the end of this run. */
  ai_pictures?: boolean;
  /** Creative slides, once the plan is made. */
  creative?: CreativeProgress | null;
  /** A lecture, planned part by part. */
  lesson?: LessonProgress | null;
  /** Figures read and rebuilt before any slide or lecture part (row 313). */
  figures?: { done: number; total: number } | null;
  /** Video mode: each chapter and the step it is on. */
  video?: { chapters: VideoChapterProgress[] } | null;
}

export type VideoStage = '' | 'plan' | 'script' | 'voice' | 'animation' | 'video' | 'done';

export interface VideoChapterProgress {
  number: number;
  title: string;
  first: number;
  last: number;
  state: 'waiting' | 'working' | 'pass' | 'review' | 'fail';
  stage: VideoStage;
}

/** A lecture's parts: how many, how many are done, the one in hand, and what is happening to it. */
export interface LessonProgress {
  parts: number;
  done: number;
  part: number;
  stage: 'plan' | 'repair' | 'join' | 'done';
  /** The slides of the part in hand. */
  first?: number;
  last?: number;
}

/** Creative slides: new slides planned, the deck's lines on them, AI pictures planned of the most allowed. */
export interface CreativeProgress {
  planned: number;
  lines: number;
  placed: number;
  pictures: number;
  allowed: number;
}
