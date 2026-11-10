import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  ColorCheck,
  Deck,
  Estimate,
  Palette,
  ProjectCreate,
  ProjectCreated,
  Run,
} from '../models/wizard.model';
import { ProjectMode } from '../models/project.model';

/** Upload, the new project wizard and run progress. */
@Injectable({ providedIn: 'root' })
export class WizardApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  /** Sends the deck with upload progress events. The API reads it; no model is called. */
  uploadDeck(file: File, consent: boolean): Observable<HttpEvent<Deck>> {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('consent', String(consent));
    return this.http.post<Deck>(`${this.base}/decks`, body, {
      reportProgress: true,
      observe: 'events',
    });
  }

  palettes(): Observable<Palette[]> {
    return this.http.get<Palette[]>(`${this.base}/palettes`);
  }

  checkColors(colors: string[]): Observable<ColorCheck> {
    return this.http.post<ColorCheck>(`${this.base}/colors/check`, { colors });
  }

  estimate(body: {
    mode: ProjectMode;
    slide_count: number;
    figure_count: number;
    figure_mode: string;
  }): Observable<Estimate> {
    return this.http.post<Estimate>(`${this.base}/projects/estimate`, body);
  }

  createProject(body: ProjectCreate): Observable<ProjectCreated> {
    return this.http.post<ProjectCreated>(`${this.base}/projects`, body);
  }

  run(projectId: string): Observable<Run> {
    return this.http.get<Run>(`${this.base}/projects/${encodeURIComponent(projectId)}/run`);
  }

  cancelRun(projectId: string): Observable<Run> {
    return this.http.post<Run>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/run/cancel`,
      {},
    );
  }
}
