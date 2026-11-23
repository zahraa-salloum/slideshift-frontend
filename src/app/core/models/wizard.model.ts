import { ProjectMode } from './project.model';
import {
  CourseFont,
  CreativeSettings,
  LessonTemplate,
  PageStyle,
  PictureSettings,
  SlidesFooter,
  SlidesLook,
} from './course.model';
import { Project } from './project.model';

export type ChangeLevel = 'faithful' | 'light' | 'rich';
export type FigureMode = 'keep' | 'rebuild';
export type ColorSource = 'slides' | 'course' | 'palette' | 'custom';
export type SlideLayout =
  'title'
  | 'bullets'
  | 'steps'
  | 'two_column'
  | 'table'
  | 'callout'
  | 'quiz'
  | 'cards'
  | 'key_point';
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
  | 'bar_chart'
  | 'line_chart'
  | 'equation'
  | 'flow'
  | 'function_plot'
  | 'code';

export interface DeckSlide {
  number: number;
  title: string;
  has_text: boolean;
  figures: number;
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
