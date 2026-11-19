import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../http/api.config';
import { EditorApi } from './editor.api';

describe('EditorApi', () => {
  let api: EditorApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), { provide: API_BASE_URL, useValue: '/api/v1' }],
    });
    api = TestBed.inject(EditorApi);
  });

  it('gives the Thank you slide a page address, so Preview opens with it (row 237)', () => {
    expect(api.pageUrl('p1', 'thank-you', 't', 0)).toBe(
      '/api/v1/projects/p1/pages/thank-you?token=t&v=0',
    );
    expect(() => api.pageUrl('p1', '../secret', 't', 0)).toThrow('Unknown page');
  });
});
