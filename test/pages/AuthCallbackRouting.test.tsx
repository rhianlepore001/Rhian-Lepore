import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  __setPendingEmailConfirmationCallback,
  captureEmailConfirmationCallback,
} from '@/utils/authConfirmationLink';
import {
  __setPendingRecoveryCallback,
  captureRecoveryCallback,
} from '@/utils/authRecoveryLink';
import { supabase } from '@/lib/supabase';

const auth = vi.hoisted(() => ({ authenticated: false, loading: false }));

vi.mock('../../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    isAuthenticated: auth.authenticated,
    loading: auth.loading,
    tutorialCompleted: false,
    role: 'owner',
    userType: 'barber',
    user: null,
  }),
}));
vi.mock('../../contexts/AlertsContext', () => ({ AlertsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../components/DynamicBranding', () => ({ DynamicBranding: () => null }));
vi.mock('../../components/MarketingConsent', () => ({ MarketingConsent: () => null }));
vi.mock('../../components/UpdatePrompt', () => ({ UpdatePrompt: () => null }));
vi.mock('../../components/onboarding/ActivationBanner', () => ({ ActivationBanner: () => null }));
vi.mock('../../components/whatsapp/WhatsAppHandoff', () => ({ WhatsAppHandoffHost: () => null }));
vi.mock('../../components/DevBugButton', () => ({ DevBugButton: () => null }));

import App from '../../App';

describe('roteamento de callbacks Auth (integração captura + App)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __setPendingEmailConfirmationCallback(null);
    __setPendingRecoveryCallback(null);
    auth.authenticated = false;
    auth.loading = false;
  });

  it('chegada em /?fluxo=confirmar-email sem payload cai em #/auth-callback (nunca /landing nem E-mail confirmado)', async () => {
    window.history.replaceState(null, '', '/?fluxo=confirmar-email');
    const rec = captureRecoveryCallback();
    expect(rec.kind).toBe('none');
    const conf = captureEmailConfirmationCallback();
    expect(conf.kind).toBe('flow_without_payload');
    expect(window.location.hash).toBe('#/auth-callback');
    expect(window.location.search).toBe('');

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Entre para continuar' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'E-mail confirmado' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Agenda e caixa da sua barbearia/i)).not.toBeInTheDocument();
  });

  it('preserva fluxo de recuperação de senha sem interceptar pela confirmação de e-mail', async () => {
    window.history.replaceState(null, '', '/?fluxo=nova-senha#access_token=tok-rec&refresh_token=ref-rec&type=recovery');
    vi.mocked(supabase.auth.setSession).mockResolvedValue({
      data: { session: { user: { id: 'u-rec' } } as any, user: { id: 'u-rec' } as any },
      error: null,
    });

    const rec = captureRecoveryCallback();
    expect(rec.kind).toBe('implicit');
    const conf = captureEmailConfirmationCallback();
    expect(conf.kind).toBe('none');
    expect(window.location.hash).toBe('#/update-password');
    expect(window.location.search).toBe('');

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Crie sua nova senha' })).toBeInTheDocument();
  });
});
