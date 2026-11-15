import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { Course, CourseCreate, CourseUpdate } from '../models/course.model';

@Injectable({ providedIn: 'root' })
export class CoursesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/courses`;

  list(): Observable<Course[]> {
    return this.http.get<Course[]>(this.base);
  }

  get(id: string): Observable<Course> {
    return this.http.get<Course>(`${this.base}/${encodeURIComponent(id)}`);
  }

  create(body: CourseCreate): Observable<Course> {
    return this.http.post<Course>(this.base, body);
  }

  /** Deletes the course and every project in it. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(id)}`);
  }

  update(id: string, body: CourseUpdate): Observable<Course> {
    return this.http.patch<Course>(`${this.base}/${encodeURIComponent(id)}`, body);
  }
}
