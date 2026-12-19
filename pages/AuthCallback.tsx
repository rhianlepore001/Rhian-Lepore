import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import {
  RecoveryCard,
  RecoveryEyebrow,
  RecoveryShell,
} from '../components/auth/RecoveryShell';
import { takeEmailConfirmationCallback } from '../utils/authConfirmationLink';
import {
  CONFIRM_RESEND_COOLDOWN_SECONDS,
  CONFIRMATION_INVALID_COPY,
  mapConfirmationResendError,
  resendConfirmationEmail,
  resolveEmailConfirmationSession,
  type ConfirmationInvalidReason,
  type ConfirmationSessionResult,
} from '../services/emailConfirmation';
import { isRateLimitError } from '../services/passwordRecovery';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Phase =
  | { name: 'checking' }
  | { name: 'ready'; userId: string }
  | { name: 'invalid'; reason: ConfirmationInvalidReason };

let resolving: Promise<ConfirmationSessionResult> | null = null;
function resolveOnce(): Promise<ConfirmationSessionResult> {
  if (!resolving) {
    resolving = resolveEmailConfirmationSession(
      supabase.auth,
      takeEmailConfirmationCallback(),
    ).finally(() => {
      setTimeout(() => {
        resolving = null;
      }, 0);
    });
  }
  return resolving;
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, loading: authLoading, user, role, tutorialCompleted } = useAuth();
  const [phase, setPhase] = useState<Phase>({ name: 'checking' });
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [resendLoading, setResendLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const navigatedRef = useRef(false);

  useEffect(() => {
    let active = true;
    resolveOnce()
      .then((result) => {
        if (!active) return;
        if (result.status === 'ready') {
          setPhase({ name: 'ready', userId: result.userId });
        } else {
          setPhase({ name: 'invalid', reason: result.reason });
        }
      })
      .catch(() => {
        if (active) setPhase({ name: 'invalid', reason: 'invalid' });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (phase.name === 'invalid') titleRef.current?.focus();
  }, [phase.name]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (phase.name !== 'ready' || navigatedRef.current) return;
    if (authLoading || !isAuthenticated || user?.id !== phase.userId) return;
    navigatedRef.current = true;
    if (role === 'staff') {
      navigate(tutorialCompleted ? '/' : '/staff-onboarding', { replace: true });
    } else {
      navigate(tutorialCompleted ? '/' : '/onboarding-wizard', { replace: true });
    }
  }, [phase, authLoading, isAuthenticated, user?.id, role, tutorialCompleted, navigate]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resendLoading || cooldown > 0) return;
    const target = email.trim();
    if (!EMAIL_RE.test(target)) {
      setFieldError('Digite um e-mail válido, como nome@exemplo.com.');
      return;
    }
    setFieldError(undefined);
    setResendError(null);
    setResendFeedback(null);
    setResendLoading(true);
    try {
      const { error } = await resendConfirmationEmail(supabase.auth, target, window.location.origin);
      if (error) throw error;
      setResendFeedback('Se este e-mail ainda estiver aguardando confirmação, enviamos um novo link.');
      setCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      setResendError(mapConfirmationResendError(err));
      if (isRateLimitError(err)) setCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <RecoveryShell testId="auth-callback-page">
      {phase.name === 'checking' && (
        <RecoveryCard>
          <div role="status" aria-live="polite" className="flex items-center gap-3 py-6" data-testid="auth-callback-checking">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--color-accent)] motion-reduce:animate-none" aria-hidden="true" />
            <span className="text-[15px] text-[var(--color-text-secondary)]">Confirmando seu e-mail…</span>
          </div>
        </RecoveryCard>
      )}

      {phase.name === 'ready' && (
        <RecoveryCard>
          <div role="status" aria-live="polite" className="flex items-center gap-3 py-6" data-testid="auth-callback-ready">
            <CheckCircle2 className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
            <span className="text-[15px] text-[var(--color-text-secondary)]">E-mail confirmado. Preparando seu acesso…</span>
          </div>
        </RecoveryCard>
      )}

      {phase.name === 'invalid' && (
        <RecoveryCard>
          <div data-testid="auth-callback-invalid" data-reason={phase.reason}>
            <RecoveryEyebrow tone="warning">Confirmação de e-mail</RecoveryEyebrow>
            <h1 ref={titleRef} tabIndex={-1} className="font-heading text-[26px] sm:text-[28px] font-bold leading-[1.1] tracking-tight focus:outline-none">
              {CONFIRMATION_INVALID_COPY[phase.reason].title}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
              {CONFIRMATION_INVALID_COPY[phase.reason].body}
            </p>

            <div className="mt-7">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigate('/login')}
                data-testid="auth-callback-login"
              >
                Ir para o login
              </Button>
            </div>

            <form onSubmit={handleResend} noValidate className="mt-6 border-t border-[var(--color-border)] pt-6 space-y-4">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                Precisa de um novo link?
              </p>

              <Input
                id="callback-resend-email"
                type="email"
                inputMode="email"
                label="E-mail"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldError) setFieldError(undefined);
                }}
                placeholder="nome@exemplo.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                error={fieldError}
                size="md"
              />

              {resendError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-3 text-sm text-[var(--color-danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{resendError}</span>
                </div>
              )}

              {resendFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-input-bg)] px-3.5 py-3 text-sm text-[var(--color-text-secondary)]"
                >
                  {resendFeedback}
                </p>
              )}

              <Button
                type="submit"
                variant="secondary"
                size="md"
                fullWidth
                loading={resendLoading}
                disabled={cooldown > 0}
                data-testid="auth-callback-resend"
              >
                {cooldown > 0 ? `Reenviar em ${formatCountdown(cooldown)}` : 'Reenviar e-mail de confirmação'}
              </Button>
            </form>
          </div>
        </RecoveryCard>
      )}
    </RecoveryShell>
  );
};
