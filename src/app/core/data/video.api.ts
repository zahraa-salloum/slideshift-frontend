import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  VideoExport,
  VideoFile,
  VideoProject,
  VideoReview,
  VideoRevisionAction,
  VideoStudio,
  VisualEdit,
} from '../models/video.model';

/** The chapter videos of a Video project. Approving an explanation never calls the model. */
@Injectable({ providedIn: 'root' })
export class VideoApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  get(projectId: string): Observable<VideoProject> {
    return this.http.get<VideoProject>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/video`,
    );
  }

  decide(
    projectId: string,
    chapter: number,
    textId: string,
    approve: boolean,
  ): Observable<VideoProject> {
    const decision = approve ? 'approve' : 'revoke';
    return this.http.post<VideoProject>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/video/chapters/${chapter}` +
        `/explanations/${encodeURIComponent(textId)}/${decision}`,
      {},
    );
  }

  private studioUrl(projectId: string, chapter: number): string {
    return (
      this.base +
      '/projects/' +
      encodeURIComponent(projectId) +
      '/video/chapters/' +
      chapter +
      '/studio'
    );
  }

  studio(projectId: string, chapter: number): Observable<VideoStudio> {
    return this.http.get<VideoStudio>(this.studioUrl(projectId, chapter));
  }

  propose(
    projectId: string,
    chapter: number,
    beat: number,
    action: VideoRevisionAction,
    text: string,
    expected: string,
    visual?: VisualEdit,
  ) {
    return this.http.post<{ revision: string; studio: VideoStudio }>(
      this.studioUrl(projectId, chapter) + '/propose',
      { beat, action, text, expected, visual },
    );
  }

  apply(projectId: string, chapter: number, revision: string, expected: string, restore: boolean) {
    return this.http.post<VideoStudio>(this.studioUrl(projectId, chapter) + '/apply', {
      revision,
      expected,
      restore,
    });
  }

  recheck(projectId: string, chapter: number, claim: string) {
    return this.http.post<VideoStudio>(this.studioUrl(projectId, chapter) + '/recheck', { claim });
  }

  reject(projectId: string, chapter: number, revision: string) {
    return this.http.post<VideoStudio>(this.studioUrl(projectId, chapter) + '/reject', {
      revision,
    });
  }

  lockScene(projectId: string, chapter: number, beat: number, locked: boolean) {
    return this.http.post<VideoStudio>(this.studioUrl(projectId, chapter) + '/lock', {
      beat,
      locked,
    });
  }

  reviewClaim(projectId: string, chapter: number, claim: string, status: VideoReview) {
    return this.http.post<VideoStudio>(this.studioUrl(projectId, chapter) + '/decision', {
      claim,
      status,
    });
  }

  /** The player page, the MP4 or the captions of one chapter, opened with the page token. */
  fileUrl(
    projectId: string,
    chapter: number,
    kind: VideoFile | 'json',
    token: string,
    download = false,
    options?: { revision?: string; scene?: number; export?: VideoExport },
  ): string {
    let query = new HttpParams().set('token', token);
    if (download) query = query.set('download', 'true');
    if (options?.revision) query = query.set('revision', options.revision);
    if (options?.scene) query = query.set('scene', options.scene);
    if (options?.export) query = query.set('export', options.export);
    return (
      `${this.base}/projects/${encodeURIComponent(projectId)}/video/chapters/${chapter}` +
      `/file.${kind}?${query.toString()}`
    );
  }
}
