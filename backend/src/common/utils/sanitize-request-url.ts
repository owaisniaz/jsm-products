export function sanitizeRequestUrl(requestUrl: string): string {
  const url = new URL(requestUrl, 'http://localhost');
  if (url.searchParams.has('token')) {
    url.searchParams.set('token', '[REDACTED]');
  }
  return `${url.pathname}${url.search}`;
}
