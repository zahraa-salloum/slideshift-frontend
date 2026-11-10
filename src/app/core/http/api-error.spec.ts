import { HttpErrorResponse } from '@angular/common/http';

import { ApiError, toApiError } from './api-error';

describe('toApiError', () => {
  it('reads problem details from the API', () => {
    const error = toApiError(
      new HttpErrorResponse({
        status: 409,
        error: {
          title: 'Conflict',
          status: 409,
          code: 'email_taken',
          detail: 'Taken.',
          request_id: 'r1',
        },
      }),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('email_taken');
    expect(error.message).toBe('Taken.');
    expect(error.requestId).toBe('r1');
  });

  it('maps validation errors to fields', () => {
    const error = toApiError(
      new HttpErrorResponse({
        status: 422,
        error: {
          title: 'Invalid request',
          status: 422,
          code: 'validation_error',
          detail: 'Some fields are missing or invalid.',
          errors: [{ loc: ['body', 'email'], msg: 'not an email' }],
        },
      }),
    );
    expect(error.fieldErrors).toEqual({ email: 'not an email' });
  });

  it('explains network failures', () => {
    expect(toApiError(new HttpErrorResponse({ status: 0 })).code).toBe('offline');
  });

  it('never shows server error text to people', () => {
    const error = toApiError(
      new HttpErrorResponse({
        status: 500,
        error: { title: 'x', status: 500, code: 'internal_error', detail: 'stack trace here' },
      }),
    );
    expect(error.message).not.toContain('stack trace');
  });
});
