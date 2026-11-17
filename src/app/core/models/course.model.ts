/** A slide template id from the Templates list (GET /templates?kind=slides), such as "classic". */
export type SlidesLook = string;
/** A lesson template id from the Templates list (GET /templates?kind=lesson), such as "classic". */
export type LessonTemplate = string;
export type PageStyle = 'scroll' | 'slides';
export type FigureMode = 'keep' | 'rebuild';
export type ChangeLevel = 'faithful' | 'light' | 'rich';
export type CourseFont = 'Inter' | 'Plus Jakarta Sans' | 'Source Serif 4';
/** Footer of a template slide: the number on the right, and with "course" the course and chapter on the left. */
export type SlidesFooter = 'number' | 'course';
/** Where SlideShift draws the course logo on slides. A lecture shows it above its title. */
export type SlidesLogo = 'cover_footer' | 'cover' | 'footer' | 'none';

/** The course logo as stored. The picture itself is GET /courses/{id}/logo. */
export interface CourseLogo {
  width: number;
  height: number;
  background_removed: boolean;
  /** Goes up with every change, so the page asks for the new picture. */
  version: number;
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
}

export const DEFAULT_PICTURES: PictureSettings = {
  mode: 'keep',
  kinds: ['photo', 'drawing'],
  style: 'match',
  approval: true,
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
  include_quiz: boolean;
  /** Figures of slides. */
  figure_mode: FigureMode;
  /** Figures of an interactive lecture. Null on courses saved before it existed: use figure_mode. */
  lesson_figure_mode?: FigureMode | null;
  slides_pictures?: PictureSettings;
  lesson_pictures?: PictureSettings;
  font: CourseFont;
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
