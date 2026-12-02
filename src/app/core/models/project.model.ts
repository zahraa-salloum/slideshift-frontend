import { CourseRef } from './course.model';

/**
 * Creative slides are template slides too: new ones, written from the deck's text, with AI pictures.
 * Video is a narrated, animated video for each chapter of a book or deck.
 */
export type ProjectMode = 'slides' | 'pdf_slides' | 'lesson' | 'creative' | 'video';

/** Slides, PDF to slides and creative slides share the slide editor, checks and downloads. */
export function makesSlides(mode: ProjectMode | null | undefined): boolean {
  return mode === 'slides' || mode === 'pdf_slides' || mode === 'creative';
}

/**
 * PDF to slides is Slides where a PDF page too full for one slide becomes several (backend split.py):
 * the same Slides choices, course defaults and editor.
 */
export function slidesChoices(mode: ProjectMode | null | undefined): boolean {
  return mode === 'slides' || mode === 'pdf_slides';
}
export type ProjectStatus = 'processing' | 'needs_review' | 'ready' | 'failed';
export type ProjectSort = 'last_edited' | 'created' | 'title';

export interface Project {
  id: string;
  title: string;
  mode: ProjectMode;
  status: ProjectStatus;
  course: CourseRef;
  slide_count: number;
  review_count: number;
  failed_count: number;
  created_at: string;
  updated_at: string;
  /** Opens the picture of the first slide or screen. Null while the project is being made. */
  preview_token?: string | null;
}

export interface StatusCounts {
  all: number;
  needs_review: number;
  processing: number;
  ready: number;
  failed: number;
}

export interface ProjectPage {
  items: Project[];
  total: number;
  counts: StatusCounts;
  course_count: number;
}

export interface ProjectQuery {
  course_id?: string | null;
  status?: ProjectStatus | null;
  mode?: ProjectMode | null;
  sort?: ProjectSort;
  limit?: number;
  offset?: number;
}

export const MODE_LABEL: Record<ProjectMode, string> = {
  slides: 'Slides',
  pdf_slides: 'PDF to slides',
  lesson: 'Interactive lecture',
  creative: 'Creative slides',
  video: 'Video',
};

/** Where a project opens: a video project has its own page, every other mode the editor. */
export function projectLink(project: { id: string; mode: ProjectMode }): string[] {
  return project.mode === 'video' ? ['/projects', project.id, 'video'] : ['/projects', project.id];
}
