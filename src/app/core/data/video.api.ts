import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { VideoFile, VideoProject } from '../models/video.model';

/** The chapter videos of a Video project. Approving an explanation never calls the model. */
@Injectable({ providedIn: 'root' })
export class VideoApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  get(projectId: string): Observable<VideoProject> {
    return this.http.get<VideoProject>(`${this.base}/projects/${encodeURIComponent(projectId)}/video`);
  }

  decide(projectId: string, chapter: number, textId: string, approve: boolean): Observable<VideoProject> {
    const decision = approve ? 'approve' : 'revoke';
    return this.http.post<VideoProject>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/video/chapters/${chapter}` +
        `/explanations/${encodeURIComponent(textId)}/${decision}`,
      {},
    );
  }

  /** The player page, the MP4 or the captions of one chapter, opened with the page token. */
  fileUrl(projectId: string, chapter: number, kind: VideoFile, token: string, download = false): string {
    let query = new HttpParams().set('token', token);
    if (download) query = query.set('download', 'true');
    return (
      `${this.base}/projects/${encodeURIComponent(projectId)}/video/chapters/${chapter}` +
      `/file.${kind}?${query.toString()}`
    );
  }
}
