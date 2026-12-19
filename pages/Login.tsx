import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { getOnboardingProgress } from '../services/onboarding';
import { mapError, formatUserFacingError, isEmailNotConfirmedError } from '../utils/mapError';
import {
    CONFIRM_RESEND_COOLDOWN_SECONDS,
    mapConfirmationResendError,
    resendConfirmationEmail,
} from '../services/emailConfirmation';
import { isRateLimitError } from '../services/passwordRecovery';
import { AgendiXLogo } from '../components/AgendiXLogo';
import { useScrollToError } from '../hooks/useScrollToError';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { applyPublicAuthTheme } from '../utils/publicAuthTheme';
import { metaTracker } from '../lib/metaTracking';
import { useMetaLandingEngagement } from '../hooks/useMetaEngagement';
import { useAccessHeading } from '../hooks/useAccessHeading';
import '../styles/access.css';

function formatCountdown(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export const Login: React.FC = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
    const [resendLoading, setResendLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [resendMessage, setResendMessage] = useState<string | null>(null);
    const [resendError, setResendError] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const errorRef = useScrollToError(error);

    const heading = useAccessHeading();
    const [params] = useSearchParams();
    const type = params.get('type');
    const segment = type === 'beauty' || type === 'barber' ? type : null;
    const loginTheme = segment ?? 'barber';

    useLayoutEffect(() => {
        applyPublicAuthTheme(loginTheme);
    }, [loginTheme]);

    useMetaLandingEngagement(segment);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
        return () => window.clearTimeout(t);
    }, [resendCooldown]);

    const handleResendConfirmation = async () => {
        if (!unconfirmedEmail || resendLoading || resendCooldown > 0) return;
        setResendLoading(true);
        setResendMessage(null);
        setResendError(null);
        try {
            const { error: resendErr } = await resendConfirmationEmail(
                supabase.auth,
                unconfirmedEmail,
                window.location.origin,
            );
            if (resendErr) throw resendErr;
            setResendMessage('Se este e-mail ainda estiver aguardando confirmação, enviamos um novo link.');
            setResendCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
        } catch (err: unknown) {
            setResendError(mapConfirmationResendError(err));
            if (isRateLimitError(err)) setResendCooldown(CONFIRM_RESEND_COOLDOWN_SECONDS);
        } finally {
            setResendLoading(false);
        }
    };

    const handleLogin = async () => {
        setLoading(true);
        setError(null);
        setUnconfirmedEmail(null);
        setResendMessage(null);
        setResendError(null);
        const { error } = await login(email, password);
        if (error) {
            setError(formatUserFacingError(mapError(error, 'Não foi possível entrar. Verifique seus dados e tente de novo.')));
            if (isEmailNotConfirmedError(error)) {
                setUnconfirmedEmail(email.trim());
            }
            setLoading(false);
            return;
        }
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                navigate('/');
                return;
            }
            const { data: profile } = await supabase
                .from('profiles')
                .select('role, company_id, tutorial_completed')
                .eq('id', user.id)
                .single();

            if (profile?.role === 'staff') {
                navigate(profile.tutorial_completed ? '/' : '/staff-onboarding');
                return;
            }

            const companyId = profile?.company_id || user.id;
            const progress = await getOnboardingProgress(companyId);

            if (!progress?.is_completed) {
                navigate('/onboarding-wizard');
            } else {
                navigate('/');
            }
        } catch {
            navigate('/');
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="access-page access-login" aria-labelledby="access-title">
            <div className="access-panel">
                <Link to="/landing" className="access-brand" aria-label="AgendiX, página inicial">
                    <AgendiXLogo size={32} isBeauty={loginTheme === 'beauty'} />
                </Link>
                <h1 id="access-title" ref={heading} tabIndex={-1}>Boas-vindas de volta</h1>
                {error && (
                    <div ref={errorRef} role="alert" tabIndex={-1}
                        className="mb-4 p-3.5 text-sm rounded-xl border bg-[var(--color-danger-bg)] border-[var(--color-danger-border)] text-[var(--color-danger)]">
                        <p>{error}</p>
                        {unconfirmedEmail && (
                            <div className="mt-2 space-y-1.5">
                                <button
                                    type="button"
                                    disabled={resendLoading || resendCooldown > 0}
                                    onClick={() => void handleResendConfirmation()}
                                    data-testid="login-resend-confirmation"
                                    className="inline-flex min-h-[44px] items-center font-bold underline disabled:opacity-60"
                                >
                                    {resendCooldown > 0
                                        ? `Reenviar em ${formatCountdown(resendCooldown)}`
                                        : resendLoading
                                            ? 'Reenviando…'
                                            : 'Reenviar e-mail de confirmação'}
                                </button>
                                {resendMessage && (
                                    <p role="status" aria-live="polite" className="text-[var(--color-text-secondary)]">
                                        {resendMessage}
                                    </p>
                                )}
                                {resendError && (
                                    <p className="text-[var(--color-danger)]">{resendError}</p>
                                )}
                            </div>
                        )}
                    </div>
                )}
                <form onSubmit={event => { event.preventDefault(); void handleLogin(); }}>
                    <Input
                        id="login-email" type="email" label="E-mail" autoComplete="username"
                        value={email} onChange={event => setEmail(event.target.value)}
                        placeholder="seu@email.com" forceTheme={loginTheme} required
                    />
                    <Input
                        id="login-password" type={showPassword ? 'text' : 'password'}
                        label="Senha" value={password} onChange={event => setPassword(event.target.value)}
                        autoComplete="current-password" forceTheme={loginTheme} required
                        iconRight={
                            <button
                                type="button" className="access-eye pointer-events-auto"
                                onClick={() => setShowPassword(prev => !prev)}
                                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        }
                    />
                    <Link to="/forgot-password" className="access-recovery">Esqueci minha senha</Link>
                    <Button type="submit" variant="primary" size="md" fullWidth loading={loading} forceTheme={loginTheme}>
                        Entrar
                    </Button>
                </form>
                <p className="access-divider">Ainda não tem conta?</p>
                <Link
                    to={segment ? `/register?type=${segment}` : '/register'}
                    onClick={() => metaTracker.ctaClick('free_trial_login', segment ?? undefined)}
                    className="access-create"
                >
                    Criar conta grátis
                </Link>
            </div>
        </main>
    );
};
