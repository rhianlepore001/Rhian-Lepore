import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Check, Eye, EyeOff, MailCheck, Scissors, Sparkles } from 'lucide-react';
import { useAuth, UserType, Region } from '../contexts/AuthContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import { useScrollToError } from '../hooks/useScrollToError';
import { PhoneInput } from '../components/PhoneInput';
import { passwordPolicyError } from '../utils/passwordPolicy';
import { PasswordStrength } from '../components/auth/PasswordStrength';
import { AgendiXLogo } from '../components/AgendiXLogo';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { mapError, formatUserFacingError } from '../utils/mapError';
import {
  mapSignupError,
  newSupportRef,
  reportUnexpectedSignupError,
  type SignupErrorAction,
} from '../utils/signupErrors';
import { useAccessHeading } from '../hooks/useAccessHeading';
import '../styles/access.css';
import { getBusinessCopy } from '../utils/businessCopy';
import {
  CONFIRM_RESEND_COOLDOWN_SECONDS,
  mapConfirmationResendError,
  resendConfirmationEmail,
} from '../services/emailConfirmation';
import { isRateLimitError } from '../services/passwordRecovery';

// Convite de colaborador: token de 256 bits em hex (staff_invites.token).
const INVITE_TOKEN_RE = /^[0-9a-f]{64}$/;
export const STALE_INVITE_MESSAGE = 'Este convite foi atualizado. Peça ao gestor um novo link.';

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const { register, isAuthenticated, role, companyId, user } = useAuth();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const typeFromUrl = searchParams.get('type');
  const validType = typeFromUrl === 'beauty' || typeFromUrl === 'barber' ? typeFromUrl : null;
  const [segment, setSegment] = useState<UserType | null>(validType);
  const userType = segment ?? 'barber';
  const heading = useAccessHeading();
  const [missingSegment, setMissingSegment] = useState(false);
  const [region, setRegion] = useState<Region>('BR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorAction, setErrorAction] = useState<SignupErrorAction | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const confirmTitleRef = useRef<HTMLHeadingElement>(null);
  // Guard síncrono: toques rápidos disparam onSubmit antes do re-render que desabilita o botão.
  const submittingRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [nameLocked, setNameLocked] = useState(false);
  const [inviteStale, setInviteStale] = useState(false);

  const companyIdFromUrl = searchParams.get('company');
  const memberIdFromUrl = searchParams.get('member');
  const inviteTokenParam = searchParams.get('invite')?.trim().toLowerCase() ?? '';
  const inviteTokenFromUrl = INVITE_TOKEN_RE.test(inviteTokenParam) ? inviteTokenParam : null;
  const isInvitedStaff = !!companyIdFromUrl;
  const { isBeauty, colors, accent, classes } = useBrutalTheme({ override: userType });
  const copy = getBusinessCopy(userType);
  const [ownerBusinessName, setOwnerBusinessName] = useState<string>('');
  const [memberRole, setMemberRole] = useState<string>('');
  const formError = error || (missingSegment ? 'Escolha Barbearia ou Salão de beleza para continuar.' : null) || (inviteStale ? null : inviteError);
  const errorRef = useScrollToError(formError);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (pendingConfirmationEmail) confirmTitleRef.current?.focus();
  }, [pendingConfirmationEmail]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', userType);
    document.documentElement.setAttribute('data-mode', 'dark');
  }, [userType]);

  useEffect(() => {
    if (!companyIdFromUrl) return;

    let cancelled = false;
    setInviteLoading(true);
    setInviteError(null);
    setInviteStale(false);

    const markStale = () => {
      setInviteError(STALE_INVITE_MESSAGE);
      setInviteStale(true);
      setInviteLoading(false);
    };

    const loadInvite = async () => {
      if (memberIdFromUrl) {
        if (!inviteTokenFromUrl) {
          markStale();
          return;
        }
        const { data, error: rpcError } = await supabase.rpc('get_team_member_for_invite', {
          p_company_id: companyIdFromUrl,
          p_member_id: memberIdFromUrl,
          p_invite_token: inviteTokenFromUrl,
        });
        if (cancelled) return;

        if (rpcError) {
          console.error('get_team_member_for_invite', rpcError);
          setInviteError(mapError(rpcError, 'Não foi possível validar o convite.').message);
          setInviteLoading(false);
          return;
        }

        const row = Array.isArray(data) ? data[0] : data;
        if (!row) {
          markStale();
          return;
        }
        if (row.staff_user_id) {
          setInviteError('Este convite já foi utilizado.');
          setInviteLoading(false);
          return;
        }

        setFullName(String(row.name || ''));
        setNameLocked(true);
        setMemberRole(String(row.role || ''));
        if (row.user_type === 'barber' || row.user_type === 'beauty') {
          setSegment(row.user_type as UserType);
        }
        if (row.business_name) setOwnerBusinessName(row.business_name);
        setInviteLoading(false);
        return;
      }

      // Convites novos exigem member_id (nome definido pelo gestor).
      // Links antigos sem member ainda abrem a empresa, mas pedem um convite atualizado.
      const { data } = await supabase.rpc('get_company_for_invite', { p_company_id: companyIdFromUrl });
      if (cancelled) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.user_type === 'barber' || row?.user_type === 'beauty') {
        setSegment(row.user_type as UserType);
      }
      if (row?.business_name) setOwnerBusinessName(row.business_name);
      setInviteError(
        'Este link está incompleto. Peça ao gestor o convite gerado ao cadastrar seu perfil na equipe.'
      );
      setInviteLoading(false);
    };

    void loadInvite();
    return () => {
      cancelled = true;
    };
  }, [companyIdFromUrl, memberIdFromUrl, inviteTokenFromUrl]);

  useEffect(() => {
    if (!isInvitedStaff || !memberIdFromUrl || !companyIdFromUrl || !inviteTokenFromUrl) return;
    if (!isAuthenticated || role !== 'staff' || companyId !== companyIdFromUrl) return;
    // O submit já vincula o convite; evita um segundo complete_staff_invite concorrente.
    if (submittingRef.current) return;

    let cancelled = false;
    const rawBirthDate = user?.user_metadata?.birth_date;
    const validBirthDate = typeof rawBirthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawBirthDate)
      ? rawBirthDate
      : null;
    void supabase
      .rpc('complete_staff_invite', {
        p_company_id: companyIdFromUrl,
        p_member_id: memberIdFromUrl,
        p_birth_date: validBirthDate,
        p_invite_token: inviteTokenFromUrl,
      })
      .then(({ error: claimError }) => {
        if (cancelled) return;
        if (claimError) {
          setError(formatUserFacingError(mapError(claimError, 'Não foi possível vincular seu acesso ao convite.')));
          return;
        }
        navigate('/staff-onboarding');
      });

    return () => {
      cancelled = true;
    };
  }, [isInvitedStaff, memberIdFromUrl, companyIdFromUrl, inviteTokenFromUrl, isAuthenticated, role, companyId, user, navigate]);

  const handleResendConfirmation = async (targetEmail: string) => {
    const cleanEmail = targetEmail.trim();
    if (!cleanEmail || resendLoading || resendCooldown > 0) return;
    setResendLoading(true);
    setResendFeedback(null);
    setResendError(null);
    try {
      const { error: resendErr } = await resendConfirmationEmail(
        supabase.auth,
        cleanEmail,
        window.location.origin,
      );
      if (resendErr) throw resendErr;
      setResendFeedback('Se este e-mail ainda estiver aguardando confirmação, enviamos um novo link.');
      setResendCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      setResendError(mapConfirmationResendError(err));
      if (isRateLimitError(err)) setResendCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
    } finally {
      setResendLoading(false);
    }
  };

  const showSignupError = (err: unknown) => {
    const view = mapSignupError(err);
    if (view.expected) {
      setError(view.message);
      setErrorAction(view.action ?? null);
      return;
    }
    // Inesperado: mantém a copy/código do mapa genérico e registra com referência.
    const ref = newSupportRef();
    const generic = mapError(err, view.message);
    setError(`${generic.message} (${generic.code} · Ref. ${ref})`);
    setErrorAction(null);
    void reportUnexpectedSignupError(
      err,
      {
        flow: isInvitedStaff ? 'staff_invite' : 'owner',
        email,
        companyId: companyIdFromUrl,
        memberId: memberIdFromUrl,
      },
      ref,
    );
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setError(null);
    setErrorAction(null);

    try {
      if (!isInvitedStaff && !segment) {
        setMissingSegment(true);
        return;
      }

      if (isInvitedStaff && nameLocked && !fullName.trim()) {
        setError('Nome do profissional não encontrado no convite.');
        return;
      }

      if (isInvitedStaff && !birthDate) {
        setError('Informe sua data de nascimento.');
        return;
      }

      if (password !== confirmPassword) {
        setError('As senhas não coincidem');
        return;
      }

      const passwordProblem = passwordPolicyError(password);
      if (passwordProblem) {
        setError(passwordProblem);
        return;
      }

      const { error, requiresEmailConfirmation } = await register({
        email,
        password,
        fullName,
        businessName: isInvitedStaff ? (ownerBusinessName || '') : businessName,
        userType,
        region,
        phone: isInvitedStaff ? '' : phone,
        companyId: companyIdFromUrl || undefined,
        teamMemberId: memberIdFromUrl || undefined,
        inviteToken: inviteTokenFromUrl || undefined,
        birthDate: isInvitedStaff ? birthDate : undefined,
      });

      if (error) {
        showSignupError(error);
        return;
      }

      if (requiresEmailConfirmation) {
        setPendingConfirmationEmail(email.trim());
        setResendCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
        setResendFeedback(null);
        setResendError(null);
        return;
      }

      if (isInvitedStaff) {
        navigate('/staff-onboarding');
      } else {
        navigate('/onboarding-wizard');
      }
    } catch (err) {
      showSignupError(err);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const errorActionLink = error && errorAction && errorAction !== 'new_invite' ? (
    errorAction === 'resend_confirmation' ? (
      email.trim() ? (
        <div className="mt-2 space-y-1.5">
          <button
            type="button"
            disabled={resendLoading || resendCooldown > 0}
            onClick={() => void handleResendConfirmation(email)}
            className="inline-flex min-h-[44px] items-center font-bold underline disabled:opacity-60"
            data-testid="signup-error-action"
          >
            {resendCooldown > 0
              ? `Reenviar em ${formatCountdown(resendCooldown)}`
              : resendLoading
                ? 'Reenviando…'
                : 'Reenviar e-mail de confirmação'}
          </button>
          {resendFeedback && (
            <p role="status" aria-live="polite" className="text-[var(--color-text-secondary)]">
              {resendFeedback}
            </p>
          )}
          {resendError && <p className="text-[var(--color-danger)]">{resendError}</p>}
        </div>
      ) : null
    ) : (
      <Link
        to={errorAction === 'recover_password' ? '/forgot-password' : (segment ? `/login?type=${segment}` : '/login')}
        className="mt-2 inline-block font-bold underline"
        data-testid="signup-error-action"
      >
        {errorAction === 'recover_password' ? 'Esqueci a senha dessa conta' : 'Fazer login'}
      </Link>
    )
  ) : null;

  // ─── CONFIRMAÇÃO DE E-MAIL PENDENTE ───────────────────────────────────────
  if (pendingConfirmationEmail) {
    const steps = isInvitedStaff
      ? [
          'Abra o e-mail enviado para sua caixa de entrada.',
          'Toque no link de confirmação para ativar seu acesso.',
          'Depois de confirmar, seu vínculo com a equipe será concluído automaticamente.',
        ]
      : [
          'Abra o e-mail enviado para sua caixa de entrada.',
          'Toque no link de confirmação para ativar sua conta.',
          'Não encontrou? Confira as pastas de spam e promoções.',
        ];

    return (
      <main className="access-page" aria-labelledby="confirm-email-title">
        <div
          className="access-panel space-y-5"
          data-testid="register-email-confirmation"
        >
          <div className="flex items-center justify-between">
            <AgendiXLogo size={28} isBeauty={isBeauty} showText={true} />
            <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${accent.bgDim} ${accent.text}`} aria-hidden="true">
              <MailCheck size={20} />
            </span>
          </div>

          <div>
            <h1 id="confirm-email-title" ref={confirmTitleRef} tabIndex={-1}>
              Confirme seu e-mail
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Enviamos um link de confirmação para ativar sua conta:
            </p>
            <p
              data-testid="register-confirmation-email"
              className="mt-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-input-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--color-text)] [overflow-wrap:anywhere]"
            >
              {pendingConfirmationEmail}
            </p>
          </div>

          <ol className="space-y-2.5 text-sm text-[var(--color-text-secondary)]">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${accent.bgDim} ${accent.text} text-xs font-semibold`} aria-hidden="true">
                  {i + 1}
                </span>
                <span className="leading-5">{step}</span>
              </li>
            ))}
          </ol>

          {resendError && (
            <div
              role="alert"
              className="p-3.5 text-xs rounded-xl bg-[var(--color-danger)]/8 border border-[var(--color-danger-border)]/30 text-[var(--color-danger)]"
            >
              {resendError}
            </div>
          )}

          {resendFeedback && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-input-bg)] px-3.5 py-3 text-xs text-[var(--color-text-secondary)]"
            >
              {resendFeedback}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              loading={resendLoading}
              disabled={resendCooldown > 0}
              onClick={() => void handleResendConfirmation(pendingConfirmationEmail)}
              forceTheme={userType}
              data-testid="register-resend-confirmation"
            >
              {resendCooldown > 0 ? `Reenviar em ${formatCountdown(resendCooldown)}` : 'Reenviar e-mail'}
            </Button>

            <Link
              to={segment ? `/login?type=${segment}` : '/login'}
              className="access-link w-full justify-center"
              data-testid="register-confirmation-login"
            >
              Já confirmei · Fazer login
            </Link>
          </div>
        </div>
      </main>
    );
  }
  // ─── STAFF CONVIDADO ──────────────────────────────────────────────────────
  if (isInvitedStaff) {
    return (
      <div className="access-page relative">
        <div className="w-full min-w-0 max-w-md relative z-10">
          <div className="relative bg-[var(--color-card)] rounded-2xl border border-[var(--color-border)] shadow-[var(--elevation-3)] overflow-hidden">

            <div className="h-[2px] w-full bg-theme-accent/40" />

            <div className="p-5 sm:p-8 space-y-6">
              <div>
                <AgendiXLogo size={28} isBeauty={isBeauty} showText={true} />
                <h1 ref={heading} tabIndex={-1} className="mt-5">
                  Bem-vindo à equipe
                </h1>
                <p className="text-sm text-[var(--color-text-secondary)] mt-1.5">
                  {ownerBusinessName
                    ? `Finalize seu acesso · ${ownerBusinessName}`
                    : 'Finalize seu acesso para entrar na equipe'}
                </p>
              </div>

              {formError && (
                <div
                  ref={errorRef}
                  role="alert"
                  tabIndex={-1}
                  className="p-3.5 text-xs rounded-xl bg-[var(--color-danger)]/8 border border-[var(--color-danger-border)]/30 text-[var(--color-danger)] font-mono"
                >
                  <p>{formError}</p>
                  {errorActionLink}
                </div>
              )}

              {inviteLoading ? (
                <p className="text-sm text-[var(--color-text-muted)] font-mono">Validando convite…</p>
              ) : inviteStale ? (
                <div
                  role="status"
                  data-testid="invite-stale"
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card-hover)] p-4 space-y-3"
                >
                  <p className="text-sm font-medium leading-relaxed text-[var(--color-text)]">{STALE_INVITE_MESSAGE}</p>
                  <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                    O gestor gera o link atual na tela Equipe.
                  </p>
                  <Link to="/login" className={`inline-block text-xs font-semibold underline underline-offset-4 ${accent.text}`}>
                    Já tenho acesso · Entrar
                  </Link>
                </div>
              ) : inviteError ? (
                <p className="text-sm text-[var(--color-text-muted)]">
                  Peça ao gestor um novo link de convite pela tela de Equipe.
                </p>
              ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                {/* Nome definido pelo gestor — nunca editável no convite com member_id */}
                {nameLocked ? (
                  <div data-testid="staff-name-locked">
                    <p className={`${classes.label} block mb-1.5`}>Nome</p>
                    <div
                      id="staff-name"
                      className={`w-full min-h-[44px] px-4 py-3 rounded-xl border ${colors.inputBorder} bg-[var(--color-card-hover)] ${colors.text} text-sm font-medium select-none pointer-events-none`}
                      aria-readonly="true"
                    >
                      {fullName}
                    </div>
                    <p className={`mt-1.5 text-xs ${colors.textMuted}`}>
                      Definido pelo gestor{memberRole ? ` · ${memberRole}` : ''} — não é possível alterar
                    </p>
                    <input type="hidden" name="fullName" value={fullName} />
                  </div>
                ) : (
                  <Input
                    id="staff-name"
                    type="text"
                    label="Nome"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Como o gestor cadastrou"
                    forceTheme={userType}
                    hint="Use o nome exatamente como o gestor cadastrou na equipe"
                  />
                )}

                <Input
                  id="staff-email"
                  type="email"
                  label="E-mail (Gmail)"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@gmail.com"
                  forceTheme={userType}
                  hint="E-mail que você usará para entrar"
                />

                <Input
                  id="staff-birthdate"
                  type="date"
                  label="Data de nascimento"
                  required
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  forceTheme={userType}
                  // iOS Safari: input date tem largura intrínseca e ignora w-full → vaza do card.
                  className="flex items-center min-w-0 max-w-full appearance-none text-left [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:min-h-[1.25em]"
                />

                <div>
                  <Input
                      id="staff-password"
                      autoComplete="new-password" type={showPassword ? 'text' : 'password'}
                      label="Senha"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      aria-describedby="staff-password-strength"
                      forceTheme={userType}
                      iconRight={
                          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} className={`pointer-events-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${colors.textMuted} hover:text-theme-text transition-colors`}>
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                      }
                  />
                  <PasswordStrength id="staff-password-strength" password={password} />
                </div>

                <Input
                    id="staff-confirm"
                    autoComplete="new-password" type={showConfirmPassword ? 'text' : 'password'}
                    label="Confirmar senha"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    forceTheme={userType}
                    iconRight={
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'} className={`pointer-events-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${colors.textMuted} hover:text-theme-text transition-colors`}>
                            {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                    }
                />

                <div className="pt-2">
                    <Button type="submit" variant="primary" size="md" fullWidth loading={loading} forceTheme={userType}>
                        {loading ? 'Criando sua conta…' : (<><Check size={16} className="mr-2" /> Criar minha conta</>)}
                    </Button>
                </div>

                <p className="text-center pt-5 border-t border-[var(--color-border)] text-sm text-[var(--color-text-secondary)]">
                  Já tem conta?{' '}
                  <Link to="/login" className="access-link">
                    Fazer login
                  </Link>
                </p>
              </form>
              )}
            </div>
          </div>

        </div>
      </div>
    );
  }

  // ─── REGISTRO COMPLETO ────────────────────────────────────────────────────
  return (
    <main className="access-page" aria-labelledby="register-title">
      <div className="w-full min-w-0 max-w-2xl">
        <div className="access-signup">
          <div className="mb-5">
            <h1 id="register-title" ref={heading} tabIndex={-1}>Crie sua conta</h1>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Já tem conta?{' '}
              <Link to={segment ? `/login?type=${segment}` : '/login'} className="access-link">Fazer login</Link>
            </p>
          </div>
          <div>
            {formError && (
              <div
                ref={errorRef}
                role="alert"
                tabIndex={-1}
                className={`mb-6 p-3.5 text-xs rounded-xl border ${isBeauty ? 'bg-[var(--color-danger-bg)] border-[var(--color-danger-border)]/20 text-[var(--color-danger)]' : 'bg-[var(--color-danger)]/8 border-[var(--color-danger-border)]/30 text-[var(--color-danger)] font-mono'
                }`}
              >
                <p>{formError}</p>
                {errorActionLink}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-6">

              <fieldset className="min-w-0">
                <legend className="mb-2">Tipo de negócio</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['barber', 'beauty'] as const).map(type => {
                    const Icon = type === 'barber' ? Scissors : Sparkles;
                    return (
                      <button
                        key={type}
                        data-testid={`category-${type}`}
                        type="button"
                        className="access-option access-segment"
                        aria-pressed={segment === type}
                        onClick={() => {
                          if (type !== segment) {
                            setShowPassword(false);
                            setShowConfirmPassword(false);
                            setMissingSegment(false);
                            setSegment(type);
                          }
                        }}
                      >
                        <Icon size={20} aria-hidden="true" />
                        {type === 'barber' ? 'Barbearia' : 'Salão de beleza'}
                        {segment === type && <Check className="absolute top-2 right-2" size={16} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Grid 2 colunas com densidade equilibrada */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">

                {/* Coluna 1: dados pessoais + região */}
                <div className="space-y-5">
                  <Input id="reg-name" autoComplete="name" type="text" label="Seu nome" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="João Silva" forceTheme={userType} />

                  <div>
                    <label htmlFor="reg-phone" className={`${classes.label} block mb-1.5`}>WhatsApp</label>
                    <PhoneInput className="access-phone" id="reg-phone" name="phone" value={phone} onChange={setPhone} region={region} onRegionChange={setRegion} forceTheme={userType} />
                  </div>

                  <fieldset className="min-w-0">
                    <legend className="mb-2">Região e moeda</legend>
                    <div className="flex gap-2">
                      <button type="button" aria-pressed={region === 'BR'} onClick={() => setRegion('BR')} className="access-option flex-1">
                        Brasil · BRL
                      </button>
                      <button type="button" aria-pressed={region === 'PT'} onClick={() => setRegion('PT')} className="access-option flex-1">
                        Portugal · EUR
                      </button>
                    </div>
                  </fieldset>
                </div>

                {/* Coluna 2: dados do negócio + acesso */}
                <div className="space-y-5">
                  <Input
                    id="reg-business" autoComplete="organization"
                    type="text"
                    label="Nome do negócio"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={copy.businessNamePlaceholder}
                    forceTheme={userType}
                  />

                  <Input id="reg-email" autoComplete="email" type="email" label="E-mail" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@empresa.com" forceTheme={userType} />

                  <div>
                    <Input
                        id="reg-password"
                        autoComplete="new-password" type={showPassword ? 'text' : 'password'}
                        label="Senha"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        aria-describedby="reg-password-strength"
                        forceTheme={userType}
                        iconRight={
                            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} className={`pointer-events-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${colors.textMuted} hover:text-theme-text transition-colors`}>
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        }
                    />
                    <PasswordStrength id="reg-password-strength" password={password} />
                  </div>
                </div>
              </div>

              {/* Confirmar senha full-width — campo de verificação merece espaço */}
              <Input
                  id="reg-confirm"
                  autoComplete="new-password" type={showConfirmPassword ? 'text' : 'password'}
                  label="Confirmar senha"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  forceTheme={userType}
                  iconRight={
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'} className={`pointer-events-auto min-h-[44px] min-w-[44px] inline-flex items-center justify-center ${colors.textMuted} hover:text-theme-text transition-colors`}>
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                  }
              />

              {/* CTA */}
              <div className="pt-2 space-y-4">
                <Button type="submit" variant="primary" size="md" fullWidth loading={loading} forceTheme={userType}>
                  <Check size={16} className="mr-2" /> Finalizar cadastro
                </Button>

                <p className="text-center text-sm text-[var(--color-text-secondary)]">
                  Ao se cadastrar, você concorda com os{' '}
                  <Link to="/termos" className="inline-flex min-h-[44px] items-center px-1 underline hover:text-[var(--color-text-secondary)] transition-colors">Termos</Link>
                  {' '}e{' '}
                  <Link to="/privacidade" className="inline-flex min-h-[44px] items-center px-1 underline hover:text-[var(--color-text-secondary)] transition-colors">Privacidade</Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
};
