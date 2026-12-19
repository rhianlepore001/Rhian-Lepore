import { describe, it, expect, vi } from 'vitest';
import {
  mapConfirmationResendError,
  resendConfirmationEmail,
  resolveEmailConfirmationSession,
} from '@/services/emailConfirmation';

function makeAuth(overrides: Record<string, unknown> = {}) {
  return {
    setSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u1' } }, user: { id: 'u1' } }, error: null }),
    exchangeCodeForSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u2' } }, user: { id: 'u2' } }, error: null }),
    verifyOtp: vi.fn().mockResolvedValue({ data: { session: { user: { id: 'u3' } }, user: { id: 'u3' } }, error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    ...overrides,
  } as any;
}

describe('emailConfirmation service', () => {
  it('resolve implicit, pkce, token_hash, error e none', async () => {
    const auth = makeAuth();
    expect(await resolveEmailConfirmationSession(auth, { kind: 'implicit', accessToken: 'a', refreshToken: 'r' }))
      .toEqual({ status: 'ready', userId: 'u1' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'pkce', code: 'c1' }))
      .toEqual({ status: 'ready', userId: 'u2' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'token_hash', tokenHash: 'th', otpType: 'signup' }))
      .toEqual({ status: 'ready', userId: 'u3' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'error', reason: 'expired', code: 'otp_expired' }))
      .toEqual({ status: 'invalid', reason: 'expired' });
    expect(await resolveEmailConfirmationSession(auth, { kind: 'none' }))
      .toEqual({ status: 'invalid', reason: 'missing' });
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

  it('envia resend com type signup e emailRedirectTo limpo', async () => {
    const auth = makeAuth();
    await resendConfirmationEmail(auth, '  mariobrega@gmail.com  ', 'https://www.agendixstudio.com/');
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
