export const CONFIRM_FLOW_PARAM = 'fluxo';
export const CONFIRM_FLOW_VALUE = 'confirmar-email';
export const AUTH_CALLBACK_HASH = '#/auth-callback';
export const ALLOWED_CONFIRM_OTP_TYPES = [
  'signup',
  'email',
  'invite',
  'magiclink',
  'email_change',
] as const;

export type ConfirmOtpType = (typeof ALLOWED_CONFIRM_OTP_TYPES)[number];
export type ConfirmationErrorReason = 'expired' | 'invalid';

export type EmailConfirmationCallback =
  | { kind: 'implicit'; accessToken: string; refreshToken: string }
  | { kind: 'pkce'; code: string }
  | { kind: 'token_hash'; tokenHash: string; otpType: ConfirmOtpType }
  | { kind: 'error'; reason: ConfirmationErrorReason; code: string | null }
  | { kind: 'none' };

const ALLOWED_OTP_SET = new Set<string>(ALLOWED_CONFIRM_OTP_TYPES);

export function buildEmailConfirmRedirectUrl(origin: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/?${CONFIRM_FLOW_PARAM}=${CONFIRM_FLOW_VALUE}`;
}

function collectParams(href: string): {
  search: URLSearchParams;
  hash: URLSearchParams;
  hashRoute: string;
} {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { search: new URLSearchParams(), hash: new URLSearchParams(), hashRoute: '' };
  }
  const rawHash = url.hash.replace(/^#/, '');
  let hashRoute = '';
  let hashQuery = rawHash;
  if (rawHash.startsWith('/')) {
    const q = rawHash.indexOf('?');
    hashRoute = q === -1 ? rawHash : rawHash.slice(0, q);
    hashQuery = q === -1 ? '' : rawHash.slice(q + 1);
  }
  return { search: url.searchParams, hash: new URLSearchParams(hashQuery), hashRoute };
}

function pick(name: string, ...sources: URLSearchParams[]): string | null {
  for (const s of sources) {
    const v = s.get(name);
    if (v) return v;
  }
  return null;
}

function classifyError(code: string | null, description: string | null): ConfirmationErrorReason {
  const text = `${code ?? ''} ${description ?? ''}`.toLowerCase();
  if (/otp_expired|expired|expirad/.test(text)) return 'expired';
  return 'invalid';
}

export function parseEmailConfirmationCallback(href: string): EmailConfirmationCallback {
  const { search, hash, hashRoute } = collectParams(href);
  const type = pick('type', hash, search);

  if (
    type === 'recovery'
    || search.get(CONFIRM_FLOW_PARAM) === 'nova-senha'
    || hashRoute === '/update-password'
  ) {
    return { kind: 'none' };
  }

  const isConfirmFlow = search.get(CONFIRM_FLOW_PARAM) === CONFIRM_FLOW_VALUE;
  const errorCode = pick('error_code', hash, search);
  const error = pick('error', hash, search);
  const errorDescription = pick('error_description', hash, search);
  const hasHashError = !hashRoute && Boolean(hash.get('error') || hash.get('error_code') || hash.get('error_description'));
  const hasQueryError = Boolean(search.get('error_code')) || (isConfirmFlow && Boolean(error || errorDescription));

  if ((errorCode || error || errorDescription) && (hasHashError || hasQueryError)) {
    return {
      kind: 'error',
      reason: classifyError(errorCode ?? error, errorDescription),
      code: errorCode ?? error,
    };
  }

  const accessToken = pick('access_token', hash, search);
  const refreshToken = pick('refresh_token', hash, search);
  if (accessToken && refreshToken) {
    return { kind: 'implicit', accessToken, refreshToken };
  }

  const tokenHash = pick('token_hash', search, hash);
  if (tokenHash) {
    const resolvedType = type ?? (isConfirmFlow ? 'email' : null);
    if (!resolvedType || !ALLOWED_OTP_SET.has(resolvedType)) {
      return { kind: 'none' };
    }
    return {
      kind: 'token_hash',
      tokenHash,
      otpType: resolvedType as ConfirmOtpType,
    };
  }

  const code = search.get('code');
  if (
    code
    && (isConfirmFlow || !hashRoute || hashRoute === '/' || hashRoute === '/auth-callback')
  ) {
    return { kind: 'pkce', code };
  }

  return { kind: 'none' };
}

let pendingConfirmationCallback: EmailConfirmationCallback | null = null;

export function captureEmailConfirmationCallback(
  win: Pick<Window, 'location' | 'history'> | undefined = typeof window !== 'undefined' ? window : undefined,
): EmailConfirmationCallback {
  if (!win) return { kind: 'none' };
  const callback = parseEmailConfirmationCallback(win.location.href);
  if (callback.kind === 'none') return callback;
  pendingConfirmationCallback = callback;
  try {
    win.history.replaceState(null, '', `${win.location.pathname}${AUTH_CALLBACK_HASH}`);
  } catch {
    win.location.hash = AUTH_CALLBACK_HASH;
  }
  return callback;
}

export function takeEmailConfirmationCallback(): EmailConfirmationCallback {
  const cb = pendingConfirmationCallback ?? { kind: 'none' as const };
  pendingConfirmationCallback = null;
  return cb;
}

export function __setPendingEmailConfirmationCallback(cb: EmailConfirmationCallback | null): void {
  pendingConfirmationCallback = cb;
}
