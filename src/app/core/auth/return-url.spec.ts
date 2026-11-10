import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it('keeps paths inside the app', () => {
    expect(safeReturnUrl('/projects?status=ready')).toBe('/projects?status=ready');
    expect(safeReturnUrl('/courses/abc')).toBe('/courses/abc');
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    '/projects\n',
    '/login',
    '/signup?x=1',
    '',
    null,
    42,
    '/' + 'a'.repeat(3000),
  ])('rejects %s', (value) => {
    expect(safeReturnUrl(value)).toBe('/');
  });
});
