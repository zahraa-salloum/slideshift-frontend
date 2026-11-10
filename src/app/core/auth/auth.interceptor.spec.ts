import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const user = { id: 'u1', email: 'a@b.edu', full_name: 'A B', role: 'lecturer', theme: 'system' };
const tokens = (access: string) => ({
  access_token: access,
  token_type: 'bearer',
  expires_in: 900,
  user,
});
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => backend.verify());

  function logIn(token: string): void {
    auth.login({ email: 'a@b.edu', password: 'x' }).subscribe();
    backend.expectOne('/api/v1/auth/login').flush(tokens(token));
  }

  it('adds the CSRF header and bearer token to API calls only', () => {
    logIn('t1');
    http.get('/api/v1/projects').subscribe();
    const req = backend.expectOne('/api/v1/projects');
    expect(req.request.headers.get('Authorization')).toBe('Bearer t1');
    expect(req.request.headers.get('X-Requested-With')).toBe('SlideShift');
    req.flush({});

    http.get('https://elsewhere.example/data').subscribe();
    const other = backend.expectOne('https://elsewhere.example/data');
    expect(other.request.headers.has('Authorization')).toBe(false);
    other.flush({});
  });

  it('refreshes once on 401 and repeats the request', () => {
    logIn('old');
    let result: unknown;
    http.get('/api/v1/me').subscribe((r) => (result = r));
    backend.expectOne('/api/v1/me').flush({ code: 'token_expired' }, unauthorized);
    backend.expectOne('/api/v1/auth/refresh').flush(tokens('new'));
    const retry = backend.expectOne('/api/v1/me');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush({ ok: true });
    expect(result).toEqual({ ok: true });
  });

  it('shares one refresh between parallel 401s', () => {
    logIn('old');
    http.get('/api/v1/courses').subscribe();
    http.get('/api/v1/projects').subscribe();
    backend.expectOne('/api/v1/courses').flush({}, unauthorized);
    backend.expectOne('/api/v1/projects').flush({}, unauthorized);
    backend.expectOne('/api/v1/auth/refresh').flush(tokens('new'));
    backend.expectOne('/api/v1/courses').flush([]);
    backend.expectOne('/api/v1/projects').flush({});
  });

  it('signs out when the refresh fails', () => {
    logIn('old');
    http.get('/api/v1/me').subscribe({ error: () => undefined });
    backend.expectOne('/api/v1/me').flush({}, unauthorized);
    backend
      .expectOne('/api/v1/auth/refresh')
      .flush({ code: 'session_revoked', detail: 'x' }, unauthorized);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.token).toBeNull();
  });

  it('forgets the session hint only when the API ends the session', () => {
    logIn('old');
    expect(localStorage.getItem('ss_session')).toBe('1');

    // The API is restarting: the session is not known, so the next load tries again.
    auth.refresh().subscribe({ error: () => undefined });
    backend.expectOne('/api/v1/auth/refresh').flush('', { status: 502, statusText: 'Bad Gateway' });
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('ss_session')).toBe('1');

    auth.refresh().subscribe({ error: () => undefined });
    backend.expectOne('/api/v1/auth/refresh').error(new ProgressEvent('error'));
    expect(localStorage.getItem('ss_session')).toBe('1');

    // The API says the session is over: forget it.
    auth.refresh().subscribe({ error: () => undefined });
    backend
      .expectOne('/api/v1/auth/refresh')
      .flush({ code: 'session_revoked', detail: 'x' }, unauthorized);
    expect(localStorage.getItem('ss_session')).toBeNull();
  });

  it('keeps the access token out of browser storage', () => {
    logIn('secret-token');
    expect(JSON.stringify({ ...localStorage })).not.toContain('secret-token');
  });
});
