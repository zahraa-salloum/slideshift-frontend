import { HttpErrorResponse } from '@angular/common/http';

/** The API's error body (RFC 9457 problem details), see the backend `app/core/errors.py`. */
export interface ProblemDetails {
  title: string;
  status: number;
  code: string;
  detail: string;
  request_id?: string | null;
  errors?: { loc: string[]; msg: string }[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const OFFLINE = 'We could not reach SlideShift. Check your connection and try again.';
const UNKNOWN = 'Something went wrong. Try again in a moment.';

function isProblem(body: unknown): body is ProblemDetails {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as ProblemDetails).code === 'string' &&
    typeof (body as ProblemDetails).detail === 'string'
  );
}

/** Turn anything thrown by HttpClient into an ApiError with a message people can read. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!(error instanceof HttpErrorResponse)) return new ApiError(0, 'unknown', UNKNOWN);
  if (error.status === 0) return new ApiError(0, 'offline', OFFLINE);
  const body: unknown = error.error;
  if (!isProblem(body)) return new ApiError(error.status, `http_${error.status}`, UNKNOWN);
  const fieldErrors: Record<string, string> = {};
  for (const item of body.errors ?? []) {
    const field = item.loc.at(-1);
    if (field && !(field in fieldErrors)) fieldErrors[field] = item.msg;
  }
  const message = error.status >= 500 ? UNKNOWN : body.detail;
  return new ApiError(error.status, body.code, message, fieldErrors, body.request_id ?? null);
}
