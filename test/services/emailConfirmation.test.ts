import { describe, it, expect, vi } from 'vitest';
import {
  mapConfirmationResendError,
  resendConfirmationEmail,
  resolveEmailConfirmationSession,
} from '@/services/emailConfirmation';

const CONFIRMED_AT = '2026-12-19T14:30:00Z';

function makeAuth(overrides: Record<string, unknown> = {}) {
  return {
    setSession: vi.fn().mockResolvedValue({
      data: { session: { user: { id: 'u1', email_confirmed_at: CONFIRMED_AT } }, user: { id: 'u1', email_confirmed_at: CONFIRMED_AT } },
      error: null,
    }),
    exchangeCodeForSession: vi.fn().mockResolvedValue({
      data: { session: { user: { id: 'u2', email_confirmed_at: CONFIRMED_AT } }, user: { id: 'u2', email_confirmed_at: CONFIRMED_AT } },
      error: null,
    }),
    verifyOtp: vi.fn().mockResolvedValue({
      data: { session: { user: { id: 'u3', email_confirmed_at: CONFIRMED_AT } }, user: { id: 'u3', email_confirmed_at: CONFIRMED_AT } },
      error: null,
    }),
    getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'prev-account', email_confirmed_at: CONFIRMED_AT } } }, error: null }),
    resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    ...overrides,
  } as any;
}

describe('emailConfirmation service', () => {
  it('resolve implicit, pkce, token_hash, error, flow_without_payload e none', async () => {
    const auth = makeAuth();
    expect(await resolveEmailConfirmationSession(auth, { kind: 'implicit', accessToken: 'a', refreshToken: 'r' }))
      .toEqual({ status: 'ready', userId: 'u1' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'pkce', code: 'c1' }))
      .toEqual({ status: 'ready', userId: 'u2' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'token_hash', tokenHash: 'th', otpType: 'signup' }))
      .toEqual({ status: 'ready', userId: 'u3' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'error', reason: 'expired', code: 'otp_expired' }))
      .toEqual({ status: 'invalid', reason: 'expired' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'flow_without_payload' }))
      .toEqual({ status: 'invalid', reason: 'missing_session' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'none' }))
      .toEqual({ status: 'invalid', reason: 'missing' });
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it('rejeita sessão retornada sem email_confirmed_at', async () => {
    const auth = makeAuth({
      setSession: vi.fn().mockResolvedValue({
        data: { session: { user: { id: 'u-unconfirmed', email_confirmed_at: null } }, user: { id: 'u-unconfirmed', email_confirmed_at: null } },
        error: null,
      }),
    });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'implicit', accessToken: 'a', refreshToken: 'r' }))
      .toEqual({ status: 'invalid', reason: 'expired' });
  });

  it('distingue erro PKCE de outro navegador (code_verifier)', async () => {
    const auth = makeAuth({
      exchangeCodeForSession: vi.fn().mockResolvedValue({
        data: { session: null, user: null },
        error: { message: 'invalid request: both auth code and code verifier should be non-empty' },
      }),
    });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'pkce', code: 'c1' }))
      .toEqual({ status: 'invalid', reason: 'other_browser' });
  });

  it('envia resend com type signup e emailRedirectTo normalizado para www', async () => {
    const auth = makeAuth();
    await resendConfirmationEmail(auth, '  mariobrega@gmail.com  ', 'https://agendixstudio.com/');
    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'mariobrega@gmail.com',
      options: { emailRedirectTo: 'https://www.agendixstudio.com/?fluxo=confirmar-email' },
    });
  });

  it('mapeia rate limit, rede e fallback neutro no reenvio', () => {
    expect(mapConfirmationResendError({ status: 429, message: 'Too many requests' })).toMatch(/Aguarde um minuto/i);
    expect(mapConfirmationResendError({ message: 'Failed to fetch' })).toMatch(/Sem conexão/i);
    expect(mapConfirmationResendError({ message: 'user not found' })).toMatch(/Não foi possível reenviar/i);
  });
});
