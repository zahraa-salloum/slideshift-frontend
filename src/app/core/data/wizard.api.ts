import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  ColorCheck,
  Deck,
  DetectedChapters,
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

  /** The deck again, with a fresh picture token. Never calls the model. */
  deck(id: string): Observable<Deck> {
    return this.http.get<Deck>(`${this.base}/decks/${encodeURIComponent(id)}`);
  }

  /** A small picture of one slide, for "Choose the slides". */
  slidePictureUrl(deckId: string, slide: number, token: string): string {
    const query = new HttpParams().set('token', token).toString();
    return `${this.base}/decks/${encodeURIComponent(deckId)}/slides/${slide}/picture?${query}`;
  }

  /** Video mode: the chapters code finds in the deck (bookmarks, chapter titles or page blocks). */
  chapters(deckId: string): Observable<DetectedChapters> {
    return this.http.get<DetectedChapters>(`${this.base}/decks/${encodeURIComponent(deckId)}/chapters`);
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
    picture_mode: string;
    /** Creative slides: the most AI pictures allowed. */
    picture_count?: number;
  }): Observable<Estimate> {
    return this.http.post<Estimate>(`${this.base}/projects/estimate`, body);
  }

  createProject(body: ProjectCreate): Observable<ProjectCreated> {
    return this.http.post<ProjectCreated>(`${this.base}/projects`, body);
  }

  /** The choices a project was made with, for "Generate again". Never calls the model. */
  projectSetup(projectId: string): Observable<ProjectCreate> {
    return this.http.get<ProjectCreate>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/setup`,
    );
  }

  /** A new run of a failed project, on the same project. */
  rerunProject(projectId: string, body: ProjectCreate): Observable<ProjectCreated> {
    return this.http.post<ProjectCreated>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/rerun`,
      body,
    );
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
