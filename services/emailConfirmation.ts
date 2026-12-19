import type { SupabaseClient } from '@supabase/supabase-js';
import {
  buildEmailConfirmRedirectUrl,
  type ConfirmationErrorReason,
  type EmailConfirmationCallback,
} from '../utils/authConfirmationLink';
import { isRateLimitError } from './passwordRecovery';

type ConfirmAuthClient = Pick<
  SupabaseClient['auth'],
  'setSession' | 'exchangeCodeForSession' | 'verifyOtp' | 'resend'
>;

export type ConfirmationInvalidReason = ConfirmationErrorReason | 'missing' | 'missing_session' | 'other_browser';

export type ConfirmationSessionResult =
  | { status: 'ready'; userId: string }
  | { status: 'invalid'; reason: ConfirmationInvalidReason };

export const CONFIRM_RESEND_COOLDOWN_SECONDS = 60;

export const CONFIRMATION_INVALID_COPY: Record<ConfirmationInvalidReason, { title: string; body: string }> = {
  expired: {
    title: 'Este link expirou ou já foi usado',
    body: 'Links de confirmação valem por pouco tempo e só podem ser usados uma vez. Se você já confirmou antes, tente entrar com e-mail e senha. Caso contrário, peça um novo link abaixo.',
  },
  invalid: {
    title: 'Não foi possível validar este link',
    body: 'O link pode estar incompleto ou já ter sido usado. Tente entrar com e-mail e senha ou peça um novo link de confirmação abaixo.',
  },
  other_browser: {
    title: 'Entre para continuar',
    body: 'Não foi possível abrir sua sessão automaticamente neste navegador ou aplicativo. Se você já confirmou seu e-mail, basta entrar com e-mail e senha para continuar a configuração.',
  },
  missing_session: {
    title: 'Entre para continuar',
    body: 'Não foi possível abrir sua sessão automaticamente neste navegador ou aplicativo. Se você já confirmou seu e-mail, basta entrar com e-mail e senha para continuar a configuração.',
  },
  missing: {
    title: 'Sessão não encontrada',
    body: 'Não foi possível iniciar seu acesso automaticamente por aqui. Se você já confirmou seu e-mail, entre com e-mail e senha para continuar.',
  },
};

function errorText(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const e = err as { code?: string; message?: string };
  return `${e.code ?? ''} ${e.message ?? ''}`.toLowerCase();
}

export function mapConfirmationResendError(err: unknown): string {
  if (isRateLimitError(err)) {
    return 'Você acabou de pedir um link. Aguarde um minuto e tente de novo.';
  }
  if (/fetch|network|load failed|failed to fetch/.test(errorText(err))) {
    return 'Sem conexão no momento. Verifique sua internet e tente de novo.';
  }
  return 'Não foi possível reenviar o e-mail agora. Tente de novo em instantes.';
}

export async function resendConfirmationEmail(
  auth: Pick<SupabaseClient['auth'], 'resend'>,
  email: string,
  origin: string,
) {
  return auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: buildEmailConfirmRedirectUrl(origin),
    },
  });
}

function extractVerifiedUserId(
  data: { session?: { user?: { id?: string; email_confirmed_at?: string | null } } | null } | null | undefined,
): string | null {
  const user = data?.session?.user;
  if (!user?.id || !user.email_confirmed_at) return null;
  return user.id;
}

export async function resolveEmailConfirmationSession(
  auth: ConfirmAuthClient,
  callback: EmailConfirmationCallback,
): Promise<ConfirmationSessionResult> {
  switch (callback.kind) {
    case 'error':
      return { status: 'invalid', reason: callback.reason };
    case 'implicit': {
      const { data, error } = await auth.setSession({
        access_token: callback.accessToken,
        refresh_token: callback.refreshToken,
      });
      if (error) return { status: 'invalid', reason: 'expired' };
      const userId = extractVerifiedUserId(data);
      return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'expired' };
    }
    case 'pkce': {
      const { data, error } = await auth.exchangeCodeForSession(callback.code);
      if (!error) {
        const userId = extractVerifiedUserId(data);
        return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'expired' };
      }
      const isOtherBrowser = /code verifier|code_verifier|flow_state/.test(errorText(error));
      return { status: 'invalid', reason: isOtherBrowser ? 'other_browser' : 'expired' };
    }
    case 'token_hash': {
      const { data, error } = await auth.verifyOtp({
        token_hash: callback.tokenHash,
        type: callback.otpType,
      });
      if (error) return { status: 'invalid', reason: 'expired' };
      const userId = extractVerifiedUserId(data);
      return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'expired' };
    }
    case 'flow_without_payload':
      return { status: 'invalid', reason: 'missing_session' };
    case 'none':
    default:
      return { status: 'invalid', reason: 'missing' };
  }
}
