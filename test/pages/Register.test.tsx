import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Register } from '@/pages/Register';

const INVITE_TOKEN = 'f'.repeat(64);

const registerMock = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    register: registerMock,
    isAuthenticated: false,
    role: 'owner',
    companyId: null,
  }),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    },
    rpc: vi.fn().mockResolvedValue({
      data: {
        id: 'member-1',
        name: 'Marcão',
        role: 'Barbeiro',
        staff_user_id: null,
        business_name: 'Barbearia Silva',
        user_type: 'barber',
      },
      error: null,
    }),
  },
}));

describe('Register page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('não escolhe o negócio pelo dono nem envia sem segmento', async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Barbearia' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Salão de beleza' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.submit(screen.getByLabelText('Seu nome').closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha Barbearia ou Salão de beleza');
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('mantém a opção da landing e oculta as senhas ao mudar o segmento', async () => {
    render(<MemoryRouter initialEntries={['/register?type=beauty']}><Register /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Salão de beleza' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar confirmação' }));
    await userEvent.click(screen.getByRole('button', { name: 'Barbearia' }));
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Confirmar senha')).toHaveAttribute('type', 'password');
  });

  it('explica e-mail já cadastrado e rola até o erro', async () => {
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
    registerMock.mockResolvedValue({
      error: { code: 'user_already_exists', message: 'User already registered' },
    });

    render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Barbearia' }));
    await userEvent.type(screen.getByLabelText('Seu nome'), 'Marcão');
    await userEvent.type(screen.getByLabelText('Nome do negócio'), 'Barbearia Silva');
    await userEvent.type(screen.getByLabelText('E-mail'), 'marcao@gmail.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /finalizar cadastro/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('e-mail já tem conta');
    expect(alert).not.toHaveTextContent('User already registered');
    expect(alert).not.toHaveTextContent('#useralre');

    await waitFor(() => {
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    });
  }, 10000);

  it('rola até o erro de senha fraca no convite da equipe', async () => {
    render(
      <MemoryRouter initialEntries={[`/register?company=owner-1&member=member-1&invite=${INVITE_TOKEN}`]}>
        <Register />
      </MemoryRouter>
    );

    await screen.findByLabelText(/e-mail \(gmail\)/i);
    await userEvent.type(screen.getByLabelText(/e-mail \(gmail\)/i), 'marcao@gmail.com');
    await userEvent.type(screen.getByLabelText(/data de nascimento/i), '1993-06-06');
    await userEvent.type(screen.getByLabelText('Senha'), 'password');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'password');
    await userEvent.click(screen.getByRole('button', { name: /criar minha conta/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/maiúscula/i);

    await waitFor(() => {
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, 10000);

  it('convite novo envia o member_id da URL — vínculo no profissional reconvidado', async () => {
    registerMock.mockResolvedValue({ error: null });

    render(
      <MemoryRouter initialEntries={[`/register?company=owner-1&member=member-new-reinvite&invite=${INVITE_TOKEN}`]}>
        <Register />
      </MemoryRouter>
    );

    await screen.findByLabelText(/e-mail \(gmail\)/i);
    await userEvent.type(screen.getByLabelText(/e-mail \(gmail\)/i), 'e2e.colab@example.com');
    await userEvent.type(screen.getByLabelText(/data de nascimento/i), '1993-06-06');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /criar minha conta/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'e2e.colab@example.com',
          companyId: 'owner-1',
          teamMemberId: 'member-new-reinvite',
          inviteToken: INVITE_TOKEN,
        }),
      );
    });
  }, 10000);

  it('cadastro em Portugal envia o telefone e a região selecionados', async () => {
    registerMock.mockResolvedValue({ error: null });

    render(<MemoryRouter><Register /></MemoryRouter>);

    await userEvent.click(screen.getByRole('button', { name: 'Salão de beleza' }));
    await userEvent.click(screen.getByRole('button', { name: 'Portugal · EUR' }));
    await userEvent.type(screen.getByLabelText('WhatsApp'), '912345678');
    await userEvent.type(screen.getByLabelText('Seu nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('Nome do negócio'), 'Studio Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /finalizar cadastro/i }));

    await waitFor(() => expect(registerMock).toHaveBeenCalledWith(expect.objectContaining({
      userType: 'beauty',
      phone: '+351912345678',
      region: 'PT',
    })));
  }, 10000);

  it('AC1: toques/submit repetidos durante o envio disparam só 1 cadastro e o botão fica em loading', async () => {
    let resolveRegister: (v: { error: null }) => void = () => {};
    registerMock.mockImplementation(() => new Promise((resolve) => { resolveRegister = resolve; }));

    render(
      <MemoryRouter initialEntries={[`/register?company=owner-1&member=member-1&invite=${INVITE_TOKEN}`]}>
        <Register />
      </MemoryRouter>
    );

    await screen.findByLabelText(/e-mail \(gmail\)/i);
    await userEvent.type(screen.getByLabelText(/e-mail \(gmail\)/i), 'tales@gmail.com');
    await userEvent.type(screen.getByLabelText(/data de nascimento/i), '1993-09-17');
    await userEvent.type(screen.getByLabelText('Senha'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'Password123!');

    const button = screen.getByRole('button', { name: /criar minha conta/i });
    const form = button.closest('form')!;
    // Mesmo tick: o re-render que desabilita o botão ainda não aconteceu.
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    fireEvent.submit(form);
    fireEvent.click(button);

    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveTextContent('Criando sua conta…');

    await act(async () => { resolveRegister({ error: null }); });
    expect(registerMock).toHaveBeenCalledTimes(1);
  }, 10000);
});
