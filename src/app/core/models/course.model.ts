import type { DiagramKind, LessonComponent, SlideLayout } from './wizard.model';

/** A slide template id from the Templates list (GET /templates?kind=slides), such as "classic". */
export type SlidesLook = string;
/** A lesson template id from the Templates list (GET /templates?kind=lesson), such as "classic". */
export type LessonTemplate = string;
export type PageStyle = 'scroll' | 'slides';
export type FigureMode = 'keep' | 'rebuild';
export type ChangeLevel = 'faithful' | 'light' | 'rich';
export type CourseFont =
  | 'Inter'
  | 'Plus Jakarta Sans'
  | 'Source Serif 4'
  | 'Atkinson Hyperlegible'
  | 'Source Sans 3'
  | 'Lexend'
  | 'Merriweather'
  | 'Nunito'
  | 'IBM Plex Sans'
  | 'Calibri'
  | 'Arial'
  | 'Aptos'
  | 'Times New Roman'
  | 'Cambria'
  | 'Georgia'
  | 'Verdana'
  | 'Tahoma'
  | 'Trebuchet MS';
/** Footer of a template slide: the number on the right, and with "course" the course and chapter on the left. */
export type SlidesFooter = 'number' | 'course';
/** Where SlideShift draws the course logo on slides. A lecture shows it above its title. */
export type SlidesLogo =
  'cover_footer' | 'cover_top_right' | 'top_right' | 'cover' | 'footer' | 'none';

/** The course logo as stored. The picture itself is GET /courses/{id}/logo. */
export interface CourseLogo {
  width: number;
  height: number;
  background_removed: boolean;
  /** Goes up with every change, so the page asks for the new picture. */
  version: number;
  /** A second logo for dark covers, found by "Match a previous deck". GET /courses/{id}/logo/cover. */
  has_cover?: boolean;
}

export type PictureKind = 'photo' | 'drawing';
export type PictureStyle = 'match' | 'flat' | 'photo';

/** AI pictures: photos and drawings made again by the image model. Charts are set by figure_mode. */
export interface PictureSettings {
  mode: 'keep' | 'replace';
  kinds: PictureKind[];
  style: PictureStyle;
  /** The new pictures wait in the editor, and the page keeps the original until approved. */
  approval: boolean;
  /** Each picture is made on white and its background removed; the picture as made is kept. */
  remove_background: boolean;
}

export const DEFAULT_PICTURES: PictureSettings = {
  mode: 'keep',
  kinds: ['photo', 'drawing'],
  style: 'match',
  approval: true,
  remove_background: false,
};

export type CreativeTheme = 'match' | 'photo' | 'flat' | 'watercolour' | 'line';
export const MAX_CREATIVE_PICTURES = 100;
export const THEME_TEXT_CHARS = 120;

/**
 * Creative slides: new slides written from the deck's text, with AI pictures. theme_text is the
 * one thing typed here that reaches a model, and only the image model sees it.
 */
export interface CreativeSettings {
  /** "most": every line is placed. "main": details may be left out (listed in the editor). */
  text: 'most' | 'main';
  /** Null: the AI decides, about one slide per idea. */
  slide_count: number | null;
  /** The most AI pictures the AI may add. 0: none. */
  pictures: number;
  theme: CreativeTheme;
  theme_text: string;
  /** The new pictures wait in the editor; the slide has no picture until approved. */
  approval: boolean;
  /** As PictureSettings.remove_background. */
  remove_background: boolean;
  /** The deck's own photos, charts and diagrams. */
  own_pictures: 'keep' | 'drop';
}

export const DEFAULT_CREATIVE: CreativeSettings = {
  text: 'most',
  slide_count: null,
  pictures: 8,
  theme: 'match',
  theme_text: '',
  approval: true,
  remove_background: false,
  own_pictures: 'drop', // always left out
};

/**
 * The theme in the lecturer's words as the image model gets it: one line, letters, numbers and
 * plain punctuation, at most THEME_TEXT_CHARS. The same rule as the API (images.clean_theme_text).
 */
export function cleanThemeText(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\s,.'()&/_-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, THEME_TEXT_CHARS)
    .trim();
}

export const THEME_LABEL: Record<CreativeTheme, string> = {
  match: 'Match the subject',
  photo: 'Realistic photo',
  flat: 'Flat illustration',
  watercolour: 'Watercolour',
  line: 'Line art',
};

export interface CourseDefaults {
  slides_look: SlidesLook;
  slides_change_level: ChangeLevel;
  /** Missing on courses saved before it existed: the slide number alone. */
  slides_footer?: SlidesFooter;
  /** Missing on courses saved before it existed: big on the cover and small in the footer. */
  slides_logo?: SlidesLogo;
  lesson_template: LessonTemplate;
  /** Not used any more: an interactive lecture is always slides. Kept as saved. */
  lesson_page_style: PageStyle;
  keep_slide_structure: boolean;
  /** Not used any more: quizzes are the Quiz layout in the wizard. Kept as saved. */
  include_quiz?: boolean;
  /** Figures of slides. */
  figure_mode: FigureMode;
  /** Figures of an interactive lecture. Null on courses saved before it existed: use figure_mode. */
  lesson_figure_mode?: FigureMode | null;
  slides_pictures?: PictureSettings;
  lesson_pictures?: PictureSettings;
  /** Missing on courses saved before creative slides existed. */
  creative?: CreativeSettings;
  font: CourseFont;
  /** Concise LLM-extracted writing and formatting guide from a lecturer's reference deck. */
  style_guide?: string;
  /**
   * The rest of what each wizard asks, so every choice of the three modes has a course default.
   * The API always sends them; optional for courses read before they existed.
   */
  /** A closing Thank you slide or screen, drawn by code. */
  thank_you_slide?: boolean;
  slides_layouts?: SlideLayout[];
  lesson_components?: LessonComponent[];
  lesson_ai_explanations?: boolean;
  lesson_diagram_kinds?: DiagramKind[];
  lesson_unverified?: 'keep_original' | 'show_with_warning';
  lesson_show_original?: boolean;
  creative_layouts?: SlideLayout[];
}

export interface Course {
  id: string;
  code: string;
  name: string;
  term: string;
  /** Four locked theme colours as #rrggbb: lecturer content, shown in its own colours. */
  colors: string[];
  defaults: CourseDefaults;
  /** Null when the course has no logo. */
  logo?: CourseLogo | null;
  project_count: number;
  needs_review_count: number;
  failed_count: number;
  created_at: string;
  updated_at: string;
}

export interface CourseCreate {
  code: string;
  name: string;
  term: string;
}

/** PATCH /courses/{id}: only the fields sent change. */
export interface CourseUpdate {
  code?: string;
  name?: string;
  term?: string;
  colors?: string[];
  defaults?: CourseDefaults;
}

export interface CourseRef {
  id: string;
  code: string;
}
