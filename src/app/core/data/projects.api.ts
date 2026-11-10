import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { Project, ProjectPage, ProjectQuery } from '../models/project.model';

@Injectable({ providedIn: 'root' })
export class ProjectsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/projects`;

  list(query: ProjectQuery = {}): Observable<ProjectPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<ProjectPage>(this.base, { params });
  }

  get(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.base}/${encodeURIComponent(id)}`);
  }

  rename(id: string, title: string): Observable<Project> {
    return this.http.patch<Project>(`${this.base}/${encodeURIComponent(id)}`, { title });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(id)}`);
  }
}
