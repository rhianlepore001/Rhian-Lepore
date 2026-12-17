import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { Clients } from '../../pages/Clients';

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'company-1' },
    companyId: 'company-1',
    role: 'owner',
    region: 'BR',
    userType: 'beauty',
    isAuthenticated: true,
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          neq: () => ({
            order: () => ({
              overrideTypes: async () => ({
                data: [
                  {
                    id: 'c1',
                    user_id: 'company-1',
                    name: 'Fernanda Carvalho',
                    phone: '11900000001',
                    email: null,
                    photo_url: null,
                    birth_date: null,
                    notes: null,
                    is_active: true,
                    created_at: new Date(Date.now() - 90 * 86400000).toISOString(),
                  },
                ],
                error: null,
              }),
            }),
          }),
        }),
      }),
    }),
  },
}));

vi.mock('../../services/crm', async () => {
  const actual = await vi.importActual<typeof import('../../services/crm')>('../../services/crm');
  return {
    ...actual,
    syncPublicClientsToCrm: vi.fn().mockResolvedValue(undefined),
    fetchClientAppointmentStats: vi.fn().mockResolvedValue([
      {
        client_id: 'c1',
        appointment_time: new Date(Date.now() - 52 * 86400000).toISOString(),
        price: 220,
      },
      {
        client_id: 'c1',
        appointment_time: new Date(Date.now() - 75 * 86400000).toISOString(),
        price: 220,
      },
    ]),
  };
});

describe('Clients — layout de nome longo e selos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exibe nome longo sem truncamento e mantém VIP e Inativo alinhados na mesma linha', async () => {
    render(
      <MemoryRouter>
        <Clients />
      </MemoryRouter>,
    );

    const heading = await screen.findByRole('heading', { name: 'Fernanda Carvalho' });
    expect(heading.className).not.toContain('truncate');
    expect(heading.className).toContain('break-words');

    const rowScope = within(heading.parentElement!);
    await waitFor(() => {
      const vipBadge = rowScope.getByText('VIP');
      const inactiveBadge = rowScope.getByText('Inativo');
      expect(vipBadge.parentElement).toBe(inactiveBadge.parentElement);
      expect(vipBadge.parentElement?.className).toContain('flex-nowrap');
      expect(vipBadge.className).toContain('whitespace-nowrap');
      expect(inactiveBadge.className).toContain('whitespace-nowrap');
    });
  });
});


it('permite recuperar uma busca vazia e acessar a ficha sem aninhar o botão do WhatsApp', async () => {
  render(<MemoryRouter><Clients /></MemoryRouter>);

  const link = await screen.findByRole('link', { name: 'Fernanda Carvalho' });
  const whatsapp = screen.getByRole('button', { name: 'WhatsApp de Fernanda Carvalho' });
  expect(link).not.toContainElement(whatsapp);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar clientes' }), { target: { value: 'Inexistente' } });
  expect(screen.queryByRole('link', { name: 'Fernanda Carvalho' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByRole('link', { name: 'Fernanda Carvalho' })).toBeInTheDocument();
});

it('sincroniza o filtro selecionado quando ?filter= muda na URL', async () => {
  render(
    <MemoryRouter initialEntries={['/clientes']}>
      <Link to="/clientes?filter=Inativo">Ver inativos</Link>
      <Clients />
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Fernanda Carvalho' });
  expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute('aria-selected', 'true');

  fireEvent.click(screen.getByRole('link', { name: 'Ver inativos' }));

  await waitFor(() => {
    expect(screen.getByRole('tab', { name: 'Inativo' })).toHaveAttribute('aria-selected', 'true');
  });
});


it('navega pelas abas com o teclado e retorna à busca ao limpar filtros', async () => {
  render(<MemoryRouter initialEntries={['/clientes?filter=VIP&search=inexistente']}><Clients /></MemoryRouter>);
  const reset = await screen.findByRole('button', { name: 'Limpar filtros' });
  fireEvent.click(reset);
  expect(screen.getByRole('searchbox')).toHaveFocus();
  expect(screen.getByRole('searchbox')).toHaveValue('');
  const all = screen.getByRole('tab', { name: 'Todos' });
  fireEvent.keyDown(all, { key: 'ArrowRight' });
  const vip = screen.getByRole('tab', { name: 'VIP' });
  expect(vip).toHaveFocus();
  expect(vip).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel', { name: 'VIP' })).toHaveAttribute('id', vip.getAttribute('aria-controls'));
  expect(screen.getByRole('link', { name: 'Fernanda Carvalho' })).toBeVisible();
  fireEvent.keyDown(vip, { key: 'Home' });
  expect(all).toHaveFocus();
});

it('remove a busca e o filtro quando a URL volta ao cadastro completo', async () => {
  render(<MemoryRouter initialEntries={['/clientes?filter=Novos&search=exemplo']}>
    <Link to="/clientes">Listar todos</Link>
    <Clients />
  </MemoryRouter>);
  await screen.findByRole('button', { name: 'Limpar filtros' });
  fireEvent.click(screen.getByRole('link', { name: 'Listar todos' }));
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('link', { name: 'Fernanda Carvalho' })).toBeVisible();
});
