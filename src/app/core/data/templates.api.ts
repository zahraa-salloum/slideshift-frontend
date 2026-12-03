import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  AdminTemplate,
  AdminTemplateIn,
  ExamplePage,
  GeneratedTemplate,
  Template,
  TemplateExample,
  TemplateKind,
} from '../models/template.model';

@Injectable({ providedIn: 'root' })
export class TemplatesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/templates`;
  private readonly lists = new Map<TemplateKind, Observable<Template[]>>();

  /** Every template of a kind, the default first. Kept for the visit: the list rarely changes. */
  list(kind: TemplateKind, fresh = false): Observable<Template[]> {
    if (fresh || !this.lists.has(kind)) {
      const params = new HttpParams().set('kind', kind);
      this.lists.set(kind, this.http.get<Template[]>(this.base, { params }).pipe(shareReplay(1)));
    }
    return this.lists.get(kind)!;
  }

  /**
   * Example pages of a template, rendered by the pipeline: every slide layout, or a lecture with
   * every component. `colors` are main, second, text and background; SlideShift's by default.
   */
  /** The slide and lesson templates the lecturer marked with the heart (row 230). */
  favorites(): Observable<Template[]> {
    return this.http.get<Template[]>(`${this.base}/favorites`);
  }

  setFavorite(kind: TemplateKind, id: string, on: boolean): Observable<void> {
    const url = `${this.base}/${kind}/${encodeURIComponent(id)}/favorite`;
    return on ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }

  /** `font` is the chosen font, built into the example pages; the system font without it. */
  example(
    kind: TemplateKind,
    id: string,
    colors: string[] | null,
    font: string | null = null,
    branding?: { courseId: string; logoPlace: string },
  ): Observable<TemplateExample> {
    let params = new HttpParams();
    for (const color of colors ?? []) params = params.append('colors', color);
    if (font) params = params.set('font', font);
    if (branding) {
      params = params.set('course_id', branding.courseId).set('logo_place', branding.logoPlace);
    }
    return this.http.get<TemplateExample>(
      `${this.base}/${kind}/${encodeURIComponent(id)}/example`,
      { params },
    );
  }

  /** The address of the example lecture page, for a frame: it moves screen by screen. */
  lessonPageUrl(id: string, colors: string[] | null): string {
    let params = new HttpParams();
    for (const color of colors ?? []) params = params.append('colors', color);
    const query = params.toString();
    return `${this.base}/lesson/${encodeURIComponent(id)}/page${query ? `?${query}` : ''}`;
  }

  // ---------------------------------------------------------------- admin templates

  private readonly admin = `${inject(API_BASE_URL)}/admin/templates`;

  adminList(): Observable<AdminTemplate[]> {
    return this.http.get<AdminTemplate[]>(this.admin);
  }

  adminGet(id: string): Observable<AdminTemplate> {
    return this.http.get<AdminTemplate>(`${this.admin}/${encodeURIComponent(id)}`);
  }

  adminCreate(body: AdminTemplateIn): Observable<AdminTemplate> {
    return this.http.post<AdminTemplate>(this.admin, body);
  }

  /** Saves the draft; lecturers keep the published version until it is published again. */
  adminUpdate(
    id: string,
    body: Partial<Pick<AdminTemplate, 'name' | 'description' | 'css' | 'colors'>>,
  ): Observable<AdminTemplate> {
    return this.http.patch<AdminTemplate>(`${this.admin}/${encodeURIComponent(id)}`, body);
  }

  /** The example in a CSS being edited, nothing saved. */
  adminPreview(
    kind: TemplateKind,
    css: string,
    colors: string[] | null,
  ): Observable<ExamplePage[]> {
    return this.http.post<ExamplePage[]>(`${this.admin}/preview`, { kind, css, colors });
  }

  /**
   * The model writes an idea (unless one is given) and the CSS, repaired against the rules and the
   * full check. Nothing is saved. Takes up to a minute.
   */
  /** The template rules as Markdown, with two example prompts, for any AI chat (row 225). */
  adminInstructions(): Observable<string> {
    return this.http.get(`${this.admin}/instructions`, { responseType: 'text' });
  }

  adminGenerate(kind: TemplateKind, idea: string, name: string): Observable<GeneratedTemplate> {
    return this.http.post<GeneratedTemplate>(`${this.admin}/generate`, { kind, idea, name });
  }

  /** The full check: three palettes, three widths for a lecture. Takes a few seconds. */
  adminCheck(id: string): Observable<AdminTemplate> {
    return this.http.post<AdminTemplate>(`${this.admin}/${encodeURIComponent(id)}/check`, {});
  }

  adminPublish(id: string, publish: boolean): Observable<AdminTemplate> {
    const action = publish ? 'publish' : 'unpublish';
    return this.http.post<AdminTemplate>(`${this.admin}/${encodeURIComponent(id)}/${action}`, {});
  }

  adminDelete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.admin}/${encodeURIComponent(id)}`);
  }

  /** A saved lesson draft as the example lecture, screen by screen (Try as a student). */
  draftPageUrl(id: string, colors: string[] | null): string {
    let params = new HttpParams();
    for (const color of colors ?? []) params = params.append('colors', color);
    const query = params.toString();
    return `${this.base}/drafts/${encodeURIComponent(id)}/page${query ? `?${query}` : ''}`;
  }
}
