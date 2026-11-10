import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { API_BASE_URL, CSRF_HEADER } from '../http/api.config';
import { AuthService } from './auth.service';

/**
 * For API calls only: adds the CSRF header and the bearer token. On a 401 from a normal
 * endpoint it refreshes the session once and repeats the request. If that fails the user
 * is sent to log in, with a way back.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(API_BASE_URL);
  if (!req.url.startsWith(api)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const isAuthCall = req.url.startsWith(`${api}/auth/`);

  const send = (request: HttpRequest<unknown>, token: string | null) =>
    next(
      request.clone({
        setHeaders: {
          [CSRF_HEADER.name]: CSRF_HEADER.value,
          ...(token && !isAuthCall ? { Authorization: `Bearer ${token}` } : {}),
        },
      }),
    );

  return send(req, auth.token).pipe(
    catchError((error: unknown) => {
      if (isAuthCall || !(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap((token) => send(req, token)),
        catchError((refreshError: unknown) => {
          auth.expireSession(router.url);
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
