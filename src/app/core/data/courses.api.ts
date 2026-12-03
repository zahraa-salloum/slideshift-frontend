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

  /** A PNG or JPEG up to 2 MB. The server keeps a redrawn copy. */
  setLogo(id: string, file: File): Observable<Course> {
    const form = new FormData();
    form.append('logo', file, file.name);
    return this.http.put<Course>(`${this.base}/${encodeURIComponent(id)}/logo`, form);
  }

  /** The logo as shown now (without its background when it was removed). */
  logo(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${encodeURIComponent(id)}/logo`, { responseType: 'blob' });
  }

  logoBackground(id: string, remove: boolean): Observable<Course> {
    return this.http.post<Course>(`${this.base}/${encodeURIComponent(id)}/logo/background`, {
      remove,
    });
  }

  /** The cover logo found by "Match a previous deck" (a white seal for a dark cover, for example). */
  coverLogo(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${encodeURIComponent(id)}/logo/cover`, {
      responseType: 'blob',
    });
  }

  /** The cover then shows the main logo. */
  removeCoverLogo(id: string): Observable<Course> {
    return this.http.delete<Course>(`${this.base}/${encodeURIComponent(id)}/logo/cover`);
  }

  removeLogo(id: string): Observable<Course> {
    return this.http.delete<Course>(`${this.base}/${encodeURIComponent(id)}/logo`);
  }

  /** Extract colours, font, logos, logo placement, and a slide template from a reference PDF deck. */
  extractStyle(
    id: string,
    file: File,
    options?: { faithful?: boolean; logoQuery?: string },
  ): Observable<Course> {
    const form = new FormData();
    form.append('file', file, file.name);
    const params = new URLSearchParams();
    params.set('faithful', String(options?.faithful ?? true));
    if (options?.logoQuery?.trim()) {
      params.set('logo_query', options.logoQuery.trim());
    }
    return this.http.post<Course>(
      `${this.base}/${encodeURIComponent(id)}/extract-style?${params.toString()}`,
      form,
    );
  }
}
