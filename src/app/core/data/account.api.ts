import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { SearchResults } from '../models/search.model';
import { UsageSummary } from '../models/usage.model';
import { ThemePreference, User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  usage(): Observable<UsageSummary> {
    return this.http.get<UsageSummary>(`${this.base}/me/usage`);
  }

  updateTheme(theme: ThemePreference): Observable<User> {
    return this.http.patch<User>(`${this.base}/me`, { theme });
  }

  search(q: string): Observable<SearchResults> {
    return this.http.get<SearchResults>(`${this.base}/search`, {
      params: new HttpParams().set('q', q),
    });
  }
}
