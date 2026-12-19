import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthCallback } from '@/pages/AuthCallback';
import { __setPendingEmailConfirmationCallback } from '@/utils/authConfirmationLink';
import { supabase } from '@/lib/supabase';

const authState = {
  isAuthenticated: false,
  loading: true,
  user: null as { id: string } | null,
  role: 'owner' as 'owner' | 'staff',
  tutorialCompleted: false,
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => authState,
}));

function renderCallback() {
  return render(
    <React.StrictMode>
      <MemoryRouter initialEntries={['/auth-callback']}>
        <Routes>
          <Route path="/auth-callback" element={<AuthCallback />} />
          <Route path="/onboarding-wizard" element={<p>WIZARD DONO</p>} />
          <Route path="/staff-onboarding" element={<p>WIZARD STAFF</p>} />
          <Route path="/" element={<p>DASHBOARD</p>} />
          <Route path="/login" element={<p>TELA LOGIN</p>} />
        </Routes>
      </MemoryRouter>
    </React.StrictMode>,
  );
}

describe('AuthCallback page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __setPendingEmailConfirmationCallback(null);
    authState.isAuthenticated = false;
    authState.loading = true;
    authState.user = null;
    authState.role = 'owner';
    authState.tutorialCompleted = false;
  });

  it('em StrictMode consome callback 1x e espera user.id coincidir no AuthContext antes de navegar', async () => {
    __setPendingEmailConfirmationCallback({ kind: 'implicit', accessToken: 'a1', refreshToken: 'r1' });
    vi.mocked(supabase.auth.setSession).mockResolvedValue({
      data: { session: { user: { id: 'owner-new' } } as any, user: { id: 'owner-new' } as any },
      error: null,
    });

    const { rerender } = renderCallback();
    await waitFor(() => expect(supabase.auth.setSession).toHaveBeenCalledTimes(1));

    // Ainda com sessão antiga de outro usuário → não pode navegar.
    authState.isAuthenticated = true;
    authState.loading = false;
    authState.user = { id: 'other-user' };
    rerender(
      <React.StrictMode>
        <MemoryRouter initialEntries={['/auth-callback']}>
          <Routes>
            <Route path="/auth-callback" element={<AuthCallback />} />
            <Route path="/onboarding-wizard" element={<p>WIZARD DONO</p>} />
          </Routes>
        </MemoryRouter>
      </React.StrictMode>,
    );
    expect(screen.queryByText('WIZARD DONO')).not.toBeInTheDocument();

    authState.user = { id: 'owner-new' };
    rerender(
      <React.StrictMode>
        <MemoryRouter initialEntries={['/auth-callback']}>
          <Routes>
            <Route path="/auth-callback" element={<AuthCallback />} />
            <Route path="/onboarding-wizard" element={<p>WIZARD DONO</p>} />
          </Routes>
        </MemoryRouter>
      </React.StrictMode>,
    );
    expect(await screen.findByText('WIZARD DONO')).toBeInTheDocument();
  });

  it('exibe erro amigável quando link expirou e permite reenviar confirmação com cooldown', async () => {
    __setPendingEmailConfirmationCallback({ kind: 'error', reason: 'expired', code: 'otp_expired' });
    vi.mocked(supabase.auth.resend).mockResolvedValue({ data: {}, error: null } as any);

    renderCallback();

    expect(await screen.findByText(/expirou ou já foi usado/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('E-mail'), 'mariobrega@gmail.com');
    const resendBtn = screen.getByTestId('auth-callback-resend');
    await userEvent.click(resendBtn);

    await waitFor(() => {
      expect(supabase.auth.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'mariobrega@gmail.com',
        options: { emailRedirectTo: expect.stringContaining('/?fluxo=confirmar-email') },
      });
    });
    expect(screen.getByText(/aguardando confirmação/i)).toBeInTheDocument();
    expect(resendBtn).toBeDisabled();

    // Enter no input durante cooldown não pode disparar novo resend.
    await userEvent.type(screen.getByLabelText('E-mail'), '{Enter}');
    expect(supabase.auth.resend).toHaveBeenCalledTimes(1);
  });

  it('aciona cooldown local quando resend retorna 429', async () => {
    __setPendingEmailConfirmationCallback({ kind: 'error', reason: 'expired', code: 'otp_expired' });
    vi.mocked(supabase.auth.resend).mockResolvedValue({
      data: { user: null, session: null },
      error: { status: 429, message: 'For security purposes, you can only request this after 60 seconds.' } as any,
    });

    renderCallback();

    expect(await screen.findByText(/expirou ou já foi usado/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('E-mail'), 'mariobrega@gmail.com');
    const resendBtn = screen.getByTestId('auth-callback-resend');
    await userEvent.click(resendBtn);

    expect(await screen.findByText(/Aguarde um minuto/i)).toBeInTheDocument();
    expect(resendBtn).toBeDisabled();
  });
});
