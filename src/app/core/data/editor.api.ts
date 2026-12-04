import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  DownloadKind,
  EditorState,
  FigurePlace,
  FigureSize,
  PictureDraft,
  TextFit,
} from '../models/editor.model';
import { ProjectMode } from '../models/project.model';

export interface AcademicReference {
  source: string;
  title: string;
  authors: string;
  year: number | null;
  url: string;
  doi?: string;
  snippet: string;
  stance?: 'supports' | 'contradicts' | 'related';
  quote?: string;
}

export interface AcademicReviewItem {
  id: string;
  slide: number;
  source_page: number;
  item_type: 'claim' | 'equation' | 'constant_unit' | 'illustration' | 'outdated' | 'figure';
  severity: 'critical' | 'warning' | 'info';
  verification_status:
    | 'source_supported'
    | 'externally_supported'
    | 'potential_error'
    | 'outdated'
    | 'unclear'
    | 'unverified'
    | 'source_figure'
    | 'ai_explanation'
    | 'figure_checked';
  approval_status: 'pending' | 'accepted' | 'rejected' | 'kept_original' | 'edited' | 'not_needed';
  original_source: string;
  current_generated: string;
  proposed_correction: string;
  original_html_eq?: string;
  proposed_html_eq?: string;
  reason: string;
  source_evidence?: { page: number; quote: string } | null;
  math_verification?: {
    verifiable?: boolean;
    equivalent?: boolean | null;
    method?: string;
    reason?: string;
  };
  dimensional_verification?: { status?: string; detail?: string };
  scientific_verification?: { status?: string; detail?: string };
  references: AcademicReference[];
  assumptions?: string[];
  limitations?: string[];
}

export interface AcademicReviewSummary {
  total_claims_evaluated: number;
  source_supported_claims: number;
  externally_supported_claims: number;
  equations_evaluated: number;
  scientifically_verified_equations: number;
  potential_scientific_errors: number;
  outdated_information: number;
  unclear_explanations: number;
  unverified_claims: number;
  pending_user_decisions: number;
  accepted_corrections: number;
  rejected_corrections: number;
  unresolved_critical_issues: number;
  /** Added 2 December 2026; absent in older reports. */
  figures_listed?: number;
  figures_from_source?: number;
  ai_explanations?: number;
  figure_descriptions?: number;
}

export interface AcademicRevisionEntry {
  id: string;
  version_kind: string;
  label: string;
  timestamp: string;
  slide: number | null;
  item_id: string | null;
  action: string;
  detail: string;
}

export interface AcademicReviewData {
  project_id: string;
  run_id: string;
  config: Record<string, unknown>;
  evidence_retrieval_status: string;
  external_queries_executed: number;
  summary: AcademicReviewSummary;
  items: AcademicReviewItem[];
  revisions: AcademicRevisionEntry[];
  can_undo: boolean;
  can_redo: boolean;
}

// The names the API serves, with the closing Thank you slide (row 237: Preview threw on it).
const PAGE_NAME =
  /^(lesson|slide-\d{1,3}|look-slide-\d{1,3}|screen-s\d{1,3}|patch-before|patch-after|thank-you)$/;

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

  deleteItem(projectId: string, mode: ProjectMode, key: string): Observable<EditorState> {
    const body =
      mode !== 'lesson'
        ? { action: 'delete_slide', slide: Number(key) }
        : { action: 'delete_section', section: key };
    return this.http.post<EditorState>(this.url(projectId, '/edits'), body);
  }

  /** Take one question out of a lecture's quiz (row 278); the others are numbered again. */
  deleteQuestion(projectId: string, section: string, question: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/edits'), {
      action: 'delete_question',
      section,
      question,
    });
  }

  /** Creative slides: add a line that is on no slide to a slide, or leave it out on purpose. */
  line(
    projectId: string,
    body: { action: 'add_line' | 'leave_line'; line: string; slide?: number },
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/lines'), body);
  }

  undo(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/undo'), {});
  }

  proposeChange(
    projectId: string,
    mode: ProjectMode,
    key: string,
    prompt: string,
  ): Observable<EditorState> {
    const target = mode !== 'lesson' ? { slide: Number(key) } : { section: key };
    return this.http.post<EditorState>(this.url(projectId, '/patch'), { prompt, ...target });
  }

  /**
   * Edit text: new words for some fields of one slide or screen. Built and checked again. `was` is the
   * text each field showed when it was opened: one changed since, in another tab, is not saved over.
   */
  saveText(
    projectId: string,
    mode: ProjectMode,
    key: string,
    fields: Record<string, string>,
    was: Record<string, string> = {},
  ): Observable<EditorState> {
    const target = mode !== 'lesson' ? { slide: Number(key) } : { section: key };
    return this.http.post<EditorState>(this.url(projectId, '/text'), { fields, was, ...target });
  }

  /** Would the slide still fit with the new words? Nothing is saved. */
  checkText(
    projectId: string,
    mode: ProjectMode,
    key: string,
    fields: Record<string, string>,
    was: Record<string, string> = {},
  ): Observable<TextFit> {
    const target = mode !== 'lesson' ? { slide: Number(key) } : { section: key };
    return this.http.post<TextFit>(this.url(projectId, '/text/check'), { fields, was, ...target });
  }

  acceptChange(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/patch/accept'), {});
  }

  rejectChange(projectId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/patch/reject'), {});
  }

  chooseFigure(projectId: string, figureId: string, versionKey: string): Observable<EditorState> {
    const body = versionKey.startsWith('image:')
      ? { version: 'image', image: versionKey.slice(6) }
      : { version: versionKey };
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/choice'), body);
  }

  figureNumbers(
    projectId: string,
    figureId: string,
    values: (number | null)[][],
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/numbers'), { values });
  }

  /** Transform slide (style transform: the slide's own lines rebuilt as a diagram) or Explain with an
   * animation (style illustrate: a drawing of the slide's concept). Both are timed builds put on the slide.
   * One small model call. */
  explainSlide(
    projectId: string,
    slide: number,
    style: 'transform' | 'illustrate' = 'transform',
  ): Observable<EditorState> {
    return this.http.post<EditorState>(
      this.url(projectId, `/slides/${slide}/explain`),
      {},
      { params: { style } },
    );
  }

  /** Cut the figure again from its original slide: box is [left, top, right, bottom] of the slide. */
  cutFigure(projectId: string, figureId: string, box: number[]): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/cut'), { box });
  }

  /** Keep a part of one picture of a figure. [0, 0, 1, 1] takes the crop back. */
  cropFigure(
    projectId: string,
    figureId: string,
    version: string,
    box: number[],
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/crop'), { version, box });
  }

  /** Remove the flat background of one picture of a figure, or put it back. */
  figureBackground(
    projectId: string,
    figureId: string,
    version: string,
    remove: boolean,
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/background'), {
      version,
      remove,
    });
  }

  /**
   * Accept anyway what a check found on one slide or screen ("page": the whole lecture), or take
   * it back (row 261). Nothing is rebuilt.
   */
  acceptCheck(
    projectId: string,
    item: string,
    check: string,
    accept: boolean,
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.url(projectId, '/checks/accept'), {
      item,
      check,
      accept,
    });
  }

  /** The lecturer compared a diagram that could not be checked with the original: it is right. */
  checkFigure(projectId: string, figureId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/checked'), {});
  }

  /**
   * Ask the image model for a new picture. A new picture place (s3a1) is first checked for room;
   * on a lecture it belongs to one screen, `section` (row 248).
   */
  newPicture(
    projectId: string,
    figureId: string,
    prompt: string,
    section = '',
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/picture'), {
      prompt,
      section,
    });
  }

  redrawFigure(projectId: string, figureId: string): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/redraw'), {});
  }

  /** Small, medium or large, or where the slide's pictures go. Rebuilt, no model call. */
  figureLook(
    projectId: string,
    figureId: string,
    look: { size: FigureSize } | { place: FigurePlace },
  ): Observable<EditorState> {
    return this.http.post<EditorState>(this.figure(projectId, figureId, '/look'), look);
  }

  /** Write it for me: the text model describes the figure as a prompt. Nothing is made. */
  pictureDraft(projectId: string, figureId: string): Observable<PictureDraft> {
    return this.http.post<PictureDraft>(this.figure(projectId, figureId, '/picture-prompt'), {});
  }

  /** A lecture screen whose slide text was reworded: the lecturer compared it and it is fine. */
  markReviewed(projectId: string, key: string, reviewed: boolean): Observable<EditorState> {
    const verb = reviewed ? 'reviewed' : 'unreviewed';
    return this.http.post<EditorState>(
      this.url(projectId, `/screens/${encodeURIComponent(key)}/${verb}`),
      {},
    );
  }

  approveText(projectId: string, textId: string, approve: boolean): Observable<EditorState> {
    const verb = approve ? 'approve' : 'revoke';
    return this.http.post<EditorState>(
      this.url(projectId, `/ai-text/${encodeURIComponent(textId)}/${verb}`),
      {},
    );
  }

  /** One version of a figure, opened with the page token (an image, or the diagram page). */
  figureUrl(
    projectId: string,
    figureId: string,
    versionKey: string,
    token: string,
    version: number,
  ): string {
    if (!/^s\d{1,3}[fap]\d{1,3}$/.test(figureId)) throw new Error(`Unknown figure ${figureId}`);
    const query = new HttpParams().set('token', token).set('v', version).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/figures/${figureId}/${encodeURIComponent(versionKey)}?${query}`;
  }

  private figure(projectId: string, figureId: string, path: string): string {
    return this.url(projectId, `/figures/${encodeURIComponent(figureId)}${path}`);
  }

  download(
    projectId: string,
    kind: DownloadKind,
    slide?: number,
    profile?: 'native_powerpoint',
  ): Observable<Blob> {
    let params = new HttpParams().set('kind', kind);
    if (slide) params = params.set('slide', slide);
    if (profile) params = params.set('profile', profile);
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

  /** A small picture of the new slide, for the slide list. `version` changes after an edit. */
  pictureUrl(projectId: string, slide: string, token: string, version: string): string {
    const query = new HttpParams().set('token', token).set('v', version).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/pictures/${encodeURIComponent(slide)}?${query}`;
  }

  /** A small picture of one screen of a lecture in slides style (from 1). */
  screenPictureUrl(projectId: string, screen: number, token: string, version: string): string {
    const query = new HttpParams().set('token', token).set('v', version).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/screen-pictures/${screen}?${query}`;
  }

  academicReview(projectId: string): Observable<AcademicReviewData> {
    return this.http.get<AcademicReviewData>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/academic-review`,
    );
  }

  decideAcademicItem(
    projectId: string,
    itemId: string,
    action: 'accept' | 'acknowledge' | 'reject' | 'keep_original' | 'edit' | 'restore' | 'undo' | 'redo',
    editedText?: string,
  ): Observable<AcademicReviewData> {
    return this.http.post<AcademicReviewData>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/academic-review/items/${encodeURIComponent(itemId)}/decide`,
      { action, edited_text: editedText ?? null },
    );
  }

  reverifyAcademicItem(projectId: string, itemId: string): Observable<AcademicReviewData> {
    return this.http.post<AcademicReviewData>(
      `${this.base}/projects/${encodeURIComponent(projectId)}/academic-review/items/${encodeURIComponent(itemId)}/reverify`,
      {},
    );
  }

  downloadAcademicReport(projectId: string): Observable<Blob> {
    return this.http.get(
      `${this.base}/projects/${encodeURIComponent(projectId)}/academic-review/report`,
      { responseType: 'blob' },
    );
  }

  originalUrl(projectId: string, slide: number, token: string): string {
    const query = new HttpParams().set('token', token).toString();
    return `${this.base}/projects/${encodeURIComponent(projectId)}/originals/${slide}?${query}`;
  }
}
