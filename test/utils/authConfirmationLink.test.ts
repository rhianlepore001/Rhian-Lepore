import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  __setPendingEmailConfirmationCallback,
  AUTH_CALLBACK_HASH,
  buildEmailConfirmRedirectUrl,
  captureEmailConfirmationCallback,
  parseEmailConfirmationCallback,
  takeEmailConfirmationCallback,
} from '@/utils/authConfirmationLink';

describe('authConfirmationLink', () => {
  beforeEach(() => {
    __setPendingEmailConfirmationCallback(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  it('gera emailRedirectTo limpo e normaliza apenas apex https://agendixstudio.com para www', () => {
    expect(buildEmailConfirmRedirectUrl('https://www.agendixstudio.com/'))
      .toBe('https://www.agendixstudio.com/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('https://www.agendixstudio.com'))
      .toBe('https://www.agendixstudio.com/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('https://agendixstudio.com'))
      .toBe('https://www.agendixstudio.com/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('https://agendixstudio.com/'))
      .toBe('https://www.agendixstudio.com/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('https://agendixstudio.com.evil.com'))
      .toBe('https://agendixstudio.com.evil.com/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('http://localhost:3000/'))
      .toBe('http://localhost:3000/?fluxo=confirmar-email');
    expect(buildEmailConfirmRedirectUrl('https://preview.vercel.app/algum-path?x=1'))
      .toBe('https://preview.vercel.app/?fluxo=confirmar-email');
  });

  it('reconhece fluxo implícito, PKCE, token_hash (allowlist), flow_without_payload e erros', () => {
    expect(parseEmailConfirmationCallback('https://app.test/#access_token=a1&refresh_token=r1&type=signup')).toEqual({
      kind: 'implicit',
      accessToken: 'a1',
      refreshToken: 'r1',
    });

    expect(parseEmailConfirmationCallback('https://app.test/#access_token=only-access&type=signup')).toEqual({
      kind: 'error',
      reason: 'invalid',
      code: 'incomplete_session',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?fluxo=confirmar-email&code=pkce-1')).toEqual({
      kind: 'pkce',
      code: 'pkce-1',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?code=pkce-2')).toEqual({
      kind: 'pkce',
      code: 'pkce-2',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?token_hash=th-1&type=signup')).toEqual({
      kind: 'token_hash',
      tokenHash: 'th-1',
      otpType: 'signup',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?token_hash=th-2&type=unknown')).toEqual({
      kind: 'error',
      reason: 'invalid',
      code: 'invalid_type',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?fluxo=confirmar-email')).toEqual({
      kind: 'flow_without_payload',
    });

    expect(parseEmailConfirmationCallback('https://app.test/?error=access_denied&error_description=bad+link')).toEqual({
      kind: 'error',
      reason: 'invalid',
      code: 'access_denied',
    });

    expect(parseEmailConfirmationCallback('https://app.test/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')).toEqual({
      kind: 'error',
      reason: 'expired',
      code: 'otp_expired',
    });
  });

  it('isola totalmente links de recuperação de senha', () => {
    expect(parseEmailConfirmationCallback('https://app.test/?fluxo=nova-senha#access_token=a1&refresh_token=r1&type=recovery')).toEqual({
      kind: 'none',
    });
    expect(parseEmailConfirmationCallback('https://app.test/?fluxo=nova-senha&code=pkce-rec')).toEqual({
      kind: 'none',
    });
    expect(parseEmailConfirmationCallback('https://app.test/?token_hash=th&type=recovery')).toEqual({
      kind: 'none',
    });
    expect(parseEmailConfirmationCallback('https://app.test/#/update-password?code=abc')).toEqual({
      kind: 'none',
    });
  });

  it('limpa search e hash via replaceState, mantém apenas em memória e entrega 1 única vez', () => {
    const replaceState = vi.fn();
    const fakeWin = {
      location: {
        href: 'https://www.agendixstudio.com/?fluxo=confirmar-email&code=segredo-123#access_token=tok&refresh_token=ref',
        pathname: '/',
        hash: '#access_token=tok&refresh_token=ref',
      } as Location,
      history: { replaceState } as unknown as History,
    };

    const captured = captureEmailConfirmationCallback(fakeWin);
    expect(captured.kind).toBe('implicit');
    expect(replaceState).toHaveBeenCalledWith(null, '', `/${AUTH_CALLBACK_HASH}`);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    expect(takeEmailConfirmationCallback()).toEqual(captured);
    expect(takeEmailConfirmationCallback()).toEqual({ kind: 'none' });
  });

  it('captura e limpa URL para token_hash com type desconhecido e fluxo=confirmar-email sem payload', () => {
    const replaceToken = vi.fn();
    const badTokenWin = {
      location: {
        href: 'https://www.agendixstudio.com/?token_hash=segredo&type=unknown',
        pathname: '/',
        hash: '',
      } as Location,
      history: { replaceState: replaceToken } as unknown as History,
    };
    expect(captureEmailConfirmationCallback(badTokenWin)).toEqual({
      kind: 'error',
      reason: 'invalid',
      code: 'invalid_type',
    });
    expect(replaceToken).toHaveBeenCalledWith(null, '', `/${AUTH_CALLBACK_HASH}`);

    const replaceEmpty = vi.fn();
    const emptyFlowWin = {
      location: {
        href: 'https://www.agendixstudio.com/?fluxo=confirmar-email',
        pathname: '/',
        hash: '',
      } as Location,
      history: { replaceState: replaceEmpty } as unknown as History,
    };
    expect(captureEmailConfirmationCallback(emptyFlowWin)).toEqual({ kind: 'flow_without_payload' });
    expect(replaceEmpty).toHaveBeenCalledWith(null, '', `/${AUTH_CALLBACK_HASH}`);
  });
});
