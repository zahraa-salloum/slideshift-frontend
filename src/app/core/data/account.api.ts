import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { SearchResults } from '../models/search.model';
import { UsageDetails, UsageSummary } from '../models/usage.model';
import { PasswordChange, ProfileUpdate, ThemePreference, User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  usage(): Observable<UsageSummary> {
    return this.http.get<UsageSummary>(`${this.base}/me/usage`);
  }

  usageDetails(): Observable<UsageDetails> {
    return this.http.get<UsageDetails>(`${this.base}/me/usage/details`);
  }

  updateTheme(theme: ThemePreference): Observable<User> {
    return this.http.patch<User>(`${this.base}/me`, { theme });
  }

  updateProfile(body: ProfileUpdate): Observable<User> {
    return this.http.patch<User>(`${this.base}/me`, body);
  }

  /** Ends every session, this one included: the user logs in again afterwards. */
  changePassword(body: PasswordChange): Observable<void> {
    return this.http.post<void>(`${this.base}/me/password`, body);
  }

  /** The server keeps a small redrawn PNG, never the uploaded file. */
  uploadPhoto(file: File): Observable<User> {
    const form = new FormData();
    form.append('photo', file, file.name);
    return this.http.post<User>(`${this.base}/me/photo`, form);
  }

  photo(): Observable<Blob> {
    return this.http.get(`${this.base}/me/photo`, { responseType: 'blob' });
  }

  removePhoto(): Observable<User> {
    return this.http.delete<User>(`${this.base}/me/photo`);
  }

  search(q: string): Observable<SearchResults> {
    return this.http.get<SearchResults>(`${this.base}/search`, {
      params: new HttpParams().set('q', q),
    });
  }
}
