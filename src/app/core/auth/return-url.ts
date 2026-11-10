/**
 * Only allow return URLs inside this app. Rejects absolute URLs, protocol relative URLs
 * ("//evil.example") and backslash tricks ("/\\evil.example"), which would otherwise make
 * the log in page an open redirect.
 */
export function safeReturnUrl(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string' || value.length > 2048) return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if ([...value].some((ch) => ch.charCodeAt(0) < 32)) return fallback;
  if (value.startsWith('/login') || value.startsWith('/signup')) return fallback;
  return value;
}
