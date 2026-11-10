import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { DownloadKind, EditorState } from '../models/editor.model';

const PAGE_NAME = /^(lesson|slide-\d{1,3}|screen-s\d{1,3}|patch-before|patch-after)$/;

@Injectable({ providedIn: 'root' })
export class EditorApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private url(projectId: string, path = ''): string {
    return `${this.base}/projects/${encodeURIComponent(projectId)}/editor${path}`;
  }

  state(projectId: string): Observable<EditorState> {
    return this.http.get<EditorState>(this.url(projectId));
  }

  deleteItem(projectId: string, mode: 'slides' | 'lesson', key: string): Observable<EditorState> {
    const body =
      mode === 'slides'
        ? { action: 'delete_slide', slide: Number(key) }
        : { action: 'delete_section', section: key };
    return this.http.post<EditorState>(this.url(projectId, '/edits'), body);
  }

  undo(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/undo'), {});
  }

  proposeChange(
    projectId: string,
    mode: 'slides' | 'lesson',
    key: string,
    prompt: string,
  ): Observable<EditorState> {
    const target = mode === 'slides' ? { slide: Number(key) } : { section: key };
    return this.http.post<EditorState>(this.url(projectId, '/patch'), { prompt, ...target });
  }

  acceptChange(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/patch/accept'), {});
  }

  rejectChange(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/patch/reject'), {});
  }

  download(projectId: string, kind: DownloadKind, slide?: number): Observable<Blob> {
    let params = new HttpParams().set('kind', kind);
    if (slide) params = params.set('slide', slide);
    return this.http.get(this.url(projectId, '/download'), { params, responseType: 'blob' });
  }

  /**
   * Address of a generated page. Only known page names are accepted, so the iframe can
   * only ever point at this API's sandboxed pages.
   */
  pageUrl(projectId: string, name: string, token: string, version: number): string {
    if (!PAGE_NAME.test(name)) throw new Error(`Unknown page ${name}`);
    const query = new HttpParams().set('token', token).set('v', version).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/pages/${name}?${query}`;
  }

  originalUrl(projectId: string, slide: number, token: string): string {
    const query = new HttpParams().set('token', token).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/originals/${slide}?${query}`;
  }
}
