const AUTH_CALLBACK_SEARCH_RE = /(?:^|[?&])(?:code|token_hash|fluxo|error_code)=/i;
const AUTH_CALLBACK_TYPE_RE = /(?:^|[?&])type=(?:signup|recovery|invite|magiclink|email|email_change)(?:&|$)/i;
const AUTH_CALLBACK_HASH_RE = /^#(?:access_token|refresh_token|code|token_hash|error|error_code)=/i;

export function isAuthCallbackLocation(loc: Pick<Location, 'search' | 'hash'>): boolean {
  const search = loc.search || '';
  const hash = loc.hash || '';
  return (
    AUTH_CALLBACK_SEARCH_RE.test(search)
    || AUTH_CALLBACK_TYPE_RE.test(search)
    || AUTH_CALLBACK_HASH_RE.test(hash)
  );
}

export function isGuestRootLocation(
  loc: Pick<Location, 'search' | 'hash'>,
  hasSession: boolean,
): boolean {
  if (hasSession || isAuthCallbackLocation(loc)) return false;
  const hash = loc.hash || '';
  return !hash || hash === '#' || hash === '#/' || hash.startsWith('#/?');
}
