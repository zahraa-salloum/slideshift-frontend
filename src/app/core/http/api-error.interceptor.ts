import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { API_BASE_URL } from './api.config';
import { toApiError } from './api-error';

/**
 * Every failed API call reaches components as an ApiError with a readable message and a
 * stable code, never as a raw HttpErrorResponse. Registered before the auth interceptor
 * so that one still sees the raw 401 it needs for the session refresh.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(inject(API_BASE_URL))) return next(req);
  return next(req).pipe(catchError((error: unknown) => throwError(() => toApiError(error))));
};
