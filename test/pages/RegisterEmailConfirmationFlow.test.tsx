import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { Register } from '@/pages/Register';
import { supabase } from '@/lib/supabase';

const auth = supabase.auth as unknown as Record<string, ReturnType<typeof vi.fn>>;
const rpc = supabase.rpc as unknown as ReturnType<typeof vi.fn>;

const COMPANY = '6d16babf-0000-4000-8000-000000000001';
const MEMBER = '8c00405e-0000-4000-8000-000000000002';
const INVITE_TOKEN = 'f'.repeat(64);

function renderRegister(initialEntry = '/register') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/onboarding-wizard" element={<p>WIZARD DONO</p>} />
          <Route path="/staff-onboarding" element={<p>WIZARD STAFF</p>} />
          <Route path="/login" element={<p>TELA LOGIN</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Cadastro com confirmação de e-mail ativa (mock estrito 42501)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.resend.mockResolvedValue({ data: {}, error: null });
    rpc.mockImplementation((name: string) => {
      if (name === 'get_team_member_for_invite') {
        return Promise.resolve({
          data: [{ id: MEMBER, name: 'Carlos', role: 'Barbeiro', staff_user_id: null, business_name: 'Barbearia Central', user_type: 'barber' }],
          error: null,
        });
      }
      return Promise.resolve({
        data: null,
        error: { code: '42501', message: `permission denied for function ${name}` },
      });
    });
  });

  it('dono com session: null mostra tela Confirme seu e-mail sem #42501 nem log_signup_error', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { id: 'owner-new', email: 'mariobrega@gmail.com', identities: [{ id: 'i1' }] }, session: null },
      error: null,
    });

    renderRegister('/register');

    await userEvent.click(screen.getByRole('button', { name: 'Barbearia' }));
    await userEvent.type(screen.getByLabelText('Seu nome'), 'Mariobrega');
    await userEvent.type(screen.getByLabelText('Nome do negócio'), 'Mário Brega');
    await userEvent.type(screen.getByLabelText('E-mail'), 'mariobrega@gmail.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha@2026');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Senha@2026');
    await userEvent.click(screen.getByRole('button', { name: /finalizar cadastro/i }));

    expect(await screen.findByTestId('register-email-confirmation')).toBeInTheDocument();
    expect(screen.getByTestId('register-confirmation-email')).toHaveTextContent('mariobrega@gmail.com');
    expect(screen.queryByText(/#42501/)).not.toBeInTheDocument();
    expect(screen.queryByText('WIZARD DONO')).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith('upsert_onboarding_progress', expect.anything());
    expect(rpc).not.toHaveBeenCalledWith('ensure_owner_profile');
    expect(rpc).not.toHaveBeenCalledWith('log_signup_error', expect.anything());
    expect(screen.getByTestId('register-confirmation-login')).toHaveAttribute('href', '/login?type=barber');
    expect(screen.getByTestId('register-resend-confirmation')).toBeDisabled();
  }, 15000);

  it('dono com session ativa continua indo para /onboarding-wizard', async () => {
    const user = { id: 'owner-live', email: 'live@example.com', identities: [{ id: 'i1' }] };
    auth.signUp.mockResolvedValue({ data: { user, session: { user } }, error: null });
    rpc.mockImplementation((name: string) =>
      Promise.resolve(name === 'ensure_owner_profile' ? { data: { status: 'created', role: 'owner' }, error: null } : { data: null, error: null }));

    renderRegister('/register');

    await userEvent.click(screen.getByRole('button', { name: 'Barbearia' }));
    await userEvent.type(screen.getByLabelText('Seu nome'), 'Owner Live');
    await userEvent.type(screen.getByLabelText('Nome do negócio'), 'Barbearia Live');
    await userEvent.type(screen.getByLabelText('E-mail'), 'live@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha@2026');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Senha@2026');
    await userEvent.click(screen.getByRole('button', { name: /finalizar cadastro/i }));

    expect(await screen.findByText('WIZARD DONO')).toBeInTheDocument();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('upsert_onboarding_progress', expect.any(Object)));
  }, 15000);

  it('staff convidado com session: null mostra tela Confirme seu e-mail sem signInWithPassword nem #unknown', async () => {
    auth.signUp.mockResolvedValue({
      data: { user: { id: 'staff-new', email: 'carlos@gmail.com', identities: [{ id: 'i1' }] }, session: null },
      error: null,
    });

    renderRegister(`/register?company=${COMPANY}&member=${MEMBER}&invite=${INVITE_TOKEN}`);

    await screen.findByLabelText(/e-mail \(gmail\)/i);
    await userEvent.type(screen.getByLabelText(/e-mail \(gmail\)/i), 'carlos@gmail.com');
    await userEvent.type(screen.getByLabelText(/data de nascimento/i), '1993-09-17');
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha@2026');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Senha@2026');
    await userEvent.click(screen.getByRole('button', { name: /criar minha conta/i }));

    expect(await screen.findByTestId('register-email-confirmation')).toBeInTheDocument();
    expect(screen.getByText(/vínculo com a equipe será concluído automaticamente/i)).toBeInTheDocument();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith('complete_staff_invite', expect.anything());
    expect(rpc).not.toHaveBeenCalledWith('log_signup_error', expect.anything());
  }, 15000);
});
