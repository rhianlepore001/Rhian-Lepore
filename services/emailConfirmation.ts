import type { SupabaseClient } from '@supabase/supabase-js';
import {
  buildEmailConfirmRedirectUrl,
  type ConfirmationErrorReason,
  type EmailConfirmationCallback,
} from '../utils/authConfirmationLink';
import { isRateLimitError } from './passwordRecovery';

type ConfirmAuthClient = Pick<
  SupabaseClient['auth'],
  'setSession' | 'exchangeCodeForSession' | 'verifyOtp' | 'getSession' | 'resend'
>;

export type ConfirmationInvalidReason = ConfirmationErrorReason | 'missing' | 'other_browser';

export type ConfirmationSessionResult =
  | { status: 'ready'; userId: string }
  | { status: 'invalid'; reason: ConfirmationInvalidReason };

export const CONFIRM_RESEND_COOLDOWN_SECONDS = 60;

export const CONFIRMATION_INVALID_COPY: Record<ConfirmationInvalidReason, { title: string; body: string }> = {
  expired: {
    title: 'Este link expirou ou já foi usado',
    body: 'Links de confirmação valem por pouco tempo e só podem ser usados uma vez. Se você já confirmou (ou se o seu provedor de e-mail abriu o link antes), tente fazer login. Caso contrário, peça um novo link abaixo.',
  },
  invalid: {
    title: 'Não foi possível validar este link',
    body: 'O link pode ter sido copiado pela metade ou já utilizado. Tente fazer login ou peça um novo e-mail de confirmação.',
  },
  other_browser: {
    title: 'Abra o link no mesmo navegador',
    body: 'Por segurança, este link precisa ser aberto no mesmo navegador em que você criou a conta. Tente fazer login ou peça um novo e-mail de confirmação por aqui.',
  },
  missing: {
    title: 'Confirmação não encontrada',
    body: 'Abra o link enviado para o seu e-mail para ativar sua conta, ou faça login se ela já estiver confirmada.',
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

async function resolveUserId(
  auth: Pick<SupabaseClient['auth'], 'getSession'>,
  fallbackUserId?: string,
): Promise<string | null> {
  if (fallbackUserId) return fallbackUserId;
  const { data } = await auth.getSession();
  return data.session?.user?.id ?? null;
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
      const userId = await resolveUserId(auth, data?.session?.user?.id ?? data?.user?.id);
      return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'expired' };
    }
    case 'pkce': {
      const { data, error } = await auth.exchangeCodeForSession(callback.code);
      if (!error) {
        const userId = await resolveUserId(auth, data?.session?.user?.id ?? data?.user?.id);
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
      const userId = await resolveUserId(auth, data?.session?.user?.id ?? data?.user?.id);
      return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'expired' };
    }
    case 'none':
    default: {
      const userId = await resolveUserId(auth);
      return userId ? { status: 'ready', userId } : { status: 'invalid', reason: 'missing' };
    }
  }
}
