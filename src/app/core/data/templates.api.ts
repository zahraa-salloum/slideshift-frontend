import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { Template, TemplateExample, TemplateKind } from '../models/template.model';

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
  example(kind: TemplateKind, id: string, colors: string[] | null): Observable<TemplateExample> {
    let params = new HttpParams();
    for (const color of colors ?? []) params = params.append('colors', color);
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
}
