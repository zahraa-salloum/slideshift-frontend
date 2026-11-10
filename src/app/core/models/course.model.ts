export type SlidesLook = 'classic' | 'modern' | 'minimal';
export type LessonTemplate = 'classic' | 'cards' | 'story';
export type PageStyle = 'scroll' | 'slides';
export type FigureMode = 'keep' | 'rebuild';
export type ChangeLevel = 'faithful' | 'light' | 'rich';
export type CourseFont = 'Inter' | 'Plus Jakarta Sans' | 'Source Serif 4';

export interface CourseDefaults {
  slides_look: SlidesLook;
  slides_change_level: ChangeLevel;
  lesson_template: LessonTemplate;
  lesson_page_style: PageStyle;
  keep_slide_structure: boolean;
  include_quiz: boolean;
  figure_mode: FigureMode;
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

export interface CourseRef {
  id: string;
  code: string;
}
