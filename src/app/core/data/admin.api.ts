import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import {
  AdminUser,
  AdminUserPage,
  AdminUserUpdate,
  Costs,
  Errors,
  ModelSettings,
  ModelSettingsUpdate,
  Months,
  RunDetail,
  RunFilters,
  RunPage,
} from '../models/admin.model';

/** The admin pages. The API checks the admin role on every request. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  months(): Observable<Months> {
    return this.http.get<Months>(`${this.base}/admin/months`);
  }

  costs(month: string): Observable<Costs> {
    return this.http.get<Costs>(`${this.base}/admin/costs`, { params: { month } });
  }

  errors(month: string): Observable<Errors> {
    return this.http.get<Errors>(`${this.base}/admin/errors`, { params: { month } });
  }

  runs(month: string, filters: RunFilters): Observable<RunPage> {
    let params = new HttpParams().set('month', month);
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, value);
    }
    return this.http.get<RunPage>(`${this.base}/admin/runs`, { params });
  }

  run(id: string): Observable<RunDetail> {
    return this.http.get<RunDetail>(`${this.base}/admin/runs/${encodeURIComponent(id)}`);
  }

  /** The pipeline's run.json. Fetched with the access token, then saved by the browser. */
  runFile(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/admin/runs/${encodeURIComponent(id)}/file`, {
      responseType: 'blob',
    });
  }

  users(month: string, page: number, q = ''): Observable<AdminUserPage> {
    let params = new HttpParams().set('month', month).set('page', page);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<AdminUserPage>(`${this.base}/admin/users`, { params });
  }

  updateUser(id: string, body: AdminUserUpdate): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`${this.base}/admin/users/${encodeURIComponent(id)}`, body);
  }

  /** `refresh` asks Gemini for its model list again instead of the one kept for 15 minutes. */
  settings(refresh = false): Observable<ModelSettings> {
    return this.http.get<ModelSettings>(`${this.base}/admin/settings`, {
      params: refresh ? { refresh: 'true' } : {},
    });
  }

  saveSettings(body: ModelSettingsUpdate): Observable<ModelSettings> {
    return this.http.patch<ModelSettings>(`${this.base}/admin/settings`, body);
  }
}
