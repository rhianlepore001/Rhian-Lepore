import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Login } from '@/pages/Login';

const loginMock = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    login: loginMock,
    userType: 'barber',
  }),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
      resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    },
    from: vi.fn(),
  },
}));

vi.mock('@/services/onboarding', () => ({
  getOnboardingProgress: vi.fn(),
}));

describe('Login page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    document.documentElement.setAttribute('data-theme', 'beauty');
    document.documentElement.setAttribute('data-mode', 'light');
    localStorage.setItem('agendix_color_mode', 'light');
  });

  it('resets leftover session theme when the form mounts', async () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('barber');
      expect(document.documentElement.getAttribute('data-mode')).toBe('dark');
    });
    expect(localStorage.getItem('agendix_color_mode')).toBe('light');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('link', { name: 'Esqueci minha senha' })).toHaveAttribute('href', '/forgot-password');
    expect(screen.getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/register');
    expect(screen.queryByTestId('category-barber')).not.toBeInTheDocument();
  });

  it.each(['barber', 'beauty'])('preserva o segmento %s no cadastro e permite ocultar a senha', async type => {
    render(<MemoryRouter initialEntries={[`/login?type=${type}`]}><Login /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', `/register?type=${type}`);
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar senha' }));
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
  });

  it('shows, focuses and scrolls to the error message when login fails', async () => {
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
    loginMock.mockResolvedValue({ error: { message: 'Invalid login credentials' } });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText('E-mail'), 'owner@test.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('E-mail ou senha incorretos');
    expect(alert).toHaveTextContent('#invalidl');

    await waitFor(() => {
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    });
  }, 10000);

  it('shows clear copy and resend action when email is not confirmed', async () => {
    const { supabase } = await import('@/lib/supabase');
    loginMock.mockResolvedValue({ error: { code: 'email_not_confirmed', message: 'Email not confirmed' } });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText('E-mail'), 'mariobrega@gmail.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Confirme seu e-mail/i);
    expect(alert).not.toHaveTextContent('#emailnot');

    const resendBtn = screen.getByTestId('login-resend-confirmation');
    await userEvent.click(resendBtn);
    await waitFor(() => {
      expect(supabase.auth.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'mariobrega@gmail.com',
        options: { emailRedirectTo: expect.stringContaining('/?fluxo=confirmar-email') },
      });
    });
    expect(alert).toHaveTextContent(/aguardando confirmação/i);
    expect(resendBtn).toBeDisabled();
  }, 10000);

  it('does not leave loading stuck when getOnboardingProgress throws after login', async () => {
    const { supabase } = await import('@/lib/supabase');
    const { getOnboardingProgress } = await import('@/services/onboarding');
    loginMock.mockResolvedValue({ error: null });
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'owner-1' } as never }, error: null });
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { role: 'owner', company_id: 'owner-1', tutorial_completed: false }, error: null }),
    } as never);
    vi.mocked(getOnboardingProgress).mockRejectedValue(new Error('network down'));

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText('E-mail'), 'owner@test.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^entrar$/i })).not.toBeDisabled();
    });
  }, 10000);

  it('redirects already-onboarded staff to dashboard instead of owner onboarding-wizard', async () => {
    const { supabase } = await import('@/lib/supabase');
    const { getOnboardingProgress } = await import('@/services/onboarding');
    loginMock.mockResolvedValue({ error: null });
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'staff-1' } as never }, error: null });
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { role: 'staff', company_id: 'owner-1', tutorial_completed: true }, error: null }),
    } as never);
    vi.mocked(getOnboardingProgress).mockResolvedValue(null);

    const { Route, Routes } = await import('react-router-dom');
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<p>DASHBOARD STAFF</p>} />
          <Route path="/onboarding-wizard" element={<p>WIZARD DONO</p>} />
        </Routes>
      </MemoryRouter>
    );

    await userEvent.type(screen.getByLabelText('E-mail'), 'staff@test.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

    expect(await screen.findByText('DASHBOARD STAFF')).toBeInTheDocument();
    expect(screen.queryByText('WIZARD DONO')).not.toBeInTheDocument();
    expect(getOnboardingProgress).not.toHaveBeenCalled();
  }, 10000);
});
