import { Course } from './course.model';
import { Project } from './project.model';

export interface SearchResults {
  query: string;
  projects: Project[];
  courses: Course[];
}
