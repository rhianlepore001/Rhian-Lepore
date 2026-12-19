import { describe, it, expect } from 'vitest';
import { isAuthCallbackLocation, isGuestRootLocation } from '@/utils/authBootGuard';

describe('authBootGuard', () => {
  it.each([
    { search: '?code=pkce-123', hash: '' },
    { search: '?token_hash=hash-123&type=signup', hash: '' },
    { search: '?fluxo=confirmar-email', hash: '' },
    { search: '?fluxo=nova-senha&code=abc', hash: '' },
    { search: '?error=access_denied&error_code=otp_expired', hash: '' },
    { search: '?error=access_denied&error_description=expired', hash: '' },
    { search: '', hash: '#access_token=t1&refresh_token=r1&type=signup' },
    { search: '', hash: '#type=signup&access_token=t1&refresh_token=r1' },
    { search: '', hash: '#error=access_denied&error_code=otp_expired' },
  ])('detecta callback Auth em %j e impede redirecionamento para landing', (loc) => {
    expect(isAuthCallbackLocation(loc)).toBe(true);
    expect(isGuestRootLocation(loc, false)).toBe(false);
  });

  it.each([
    { search: '', hash: '' },
    { search: '', hash: '#/' },
    { search: '?utm_source=instagram', hash: '' },
    { search: '', hash: '#/?tipo=beauty' },
  ])('mantém raiz pública de visitante na landing em %j', (loc) => {
    expect(isAuthCallbackLocation(loc)).toBe(false);
    expect(isGuestRootLocation(loc, false)).toBe(true);
    expect(isGuestRootLocation(loc, true)).toBe(false);
  });

  it('não trata rotas internas no hash como landing', () => {
    expect(isGuestRootLocation({ search: '', hash: '#/register' }, false)).toBe(false);
    expect(isGuestRootLocation({ search: '', hash: '#/auth-callback' }, false)).toBe(false);
  });
});
