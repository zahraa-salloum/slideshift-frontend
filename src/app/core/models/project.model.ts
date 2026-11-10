import { CourseRef } from './course.model';

export type ProjectMode = 'slides' | 'lesson';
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
  lesson: 'Interactive lecture',
};
