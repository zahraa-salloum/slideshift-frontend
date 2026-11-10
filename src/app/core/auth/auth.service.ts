import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';

import { API_BASE_URL } from '../http/api.config';
import { toApiError } from '../http/api-error';
import { LoginRequest, SignupRequest, TokenResponse, User } from '../models/user.model';
import { safeReturnUrl } from './return-url';

/** Only a hint that a session may exist, so first time visitors do not trigger a refresh call.
 *  It holds no secret: the session itself is the HttpOnly refresh cookie. */
const SESSION_HINT_KEY = 'ss_session';

/**
 * Holds the signed in user and the short lived access token.
 *
 * The access token lives in memory only (never in localStorage), so an injected script can
 * not read it from storage. The refresh token is an HttpOnly cookie the browser sends only
 * to /api/v1/auth. On reload the session is restored with one refresh call.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = inject(API_BASE_URL);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly userState = signal<User | null>(null);
  private accessToken: string | null = null;
  private refreshInFlight: Observable<string> | null = null;

  readonly user = this.userState.asReadonly();
  readonly isAuthenticated = computed(() => this.userState() !== null);
  readonly isAdmin = computed(() => this.userState()?.role === 'admin');

  get token(): string | null {
    return this.accessToken;
  }

  login(body: LoginRequest): Observable<User> {
    return this.authRequest('login', body);
  }

  signup(body: SignupRequest): Observable<User> {
    return this.authRequest('signup', body);
  }

  resetPassword(token: string, newPassword: string): Observable<User> {
    return this.authRequest('reset-password', { token, new_password: newPassword });
  }

  forgotPassword(email: string): Observable<string> {
    return this.http.post<{ message: string }>(`${this.api}/auth/forgot-password`, { email }).pipe(
      map((r) => r.message),
      catchError((e: unknown) => throwError(() => toApiError(e))),
    );
  }

  /**
   * Exchange the refresh cookie for a new access token. Concurrent callers share one
   * request. A cookie renewed a moment ago that never reached the browser is renewed again
   * by the API, so a reload during a refresh does not log out.
   */
  refresh(): Observable<string> {
    this.refreshInFlight ??= this.http.post<TokenResponse>(`${this.api}/auth/refresh`, {}).pipe(
      tap((r) => this.accept(r)),
      map((r) => r.access_token),
      catchError((e: unknown) => {
        const error = toApiError(e);
        // Only the API saying "no session" ends it. When the API could not be reached
        // (restarting, offline), the session is not known yet: forget the user for this
        // page, but keep the hint so the next load tries the cookie again.
        if (error.status === 401 || error.status === 403) this.clear();
        else this.forgetUser();
        return throwError(() => error);
      }),
      finalize(() => (this.refreshInFlight = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshInFlight;
  }

  /** Called once at start up in the browser. Never throws. */
  async restoreSession(): Promise<void> {
    if (!this.isBrowser || !this.readHint()) return;
    await firstValueFrom(this.refresh().pipe(catchError(() => of(null))));
  }

  logout(): void {
    this.http
      .post(`${this.api}/auth/logout`, {})
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        this.clear();
        void this.router.navigateByUrl('/login');
      });
  }

  /**
   * Session ended elsewhere (expired, revoked) or on purpose (password changed). Go to log in
   * and come back afterwards. `notice` names a fixed message the log in page shows.
   */
  expireSession(returnUrl: string, notice?: 'password_changed'): void {
    this.clear();
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: safeReturnUrl(returnUrl), notice },
    });
  }

  setUser(user: User): void {
    this.userState.set(user);
  }

  private authRequest(path: string, body: object): Observable<User> {
    return this.http.post<TokenResponse>(`${this.api}/auth/${path}`, body).pipe(
      tap((r) => this.accept(r)),
      map((r) => r.user),
      catchError((e: unknown) => throwError(() => toApiError(e))),
    );
  }

  private accept(response: TokenResponse): void {
    this.accessToken = response.access_token;
    this.userState.set(response.user);
    this.writeHint(true);
  }

  private forgetUser(): void {
    this.accessToken = null;
    this.userState.set(null);
  }

  private clear(): void {
    this.accessToken = null;
    this.userState.set(null);
    this.writeHint(false);
  }

  private readHint(): boolean {
    try {
      return localStorage.getItem(SESSION_HINT_KEY) === '1';
    } catch {
      return true; // storage blocked: try the refresh anyway
    }
  }

  private writeHint(on: boolean): void {
    if (!this.isBrowser) return;
    try {
      if (on) localStorage.setItem(SESSION_HINT_KEY, '1');
      else localStorage.removeItem(SESSION_HINT_KEY);
    } catch {
      /* storage blocked: the hint is only an optimisation */
    }
  }
}
