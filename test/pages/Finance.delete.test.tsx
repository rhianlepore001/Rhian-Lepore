import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/ui';
import { Finance } from '@/pages/Finance';

const AUTH = {
  user: { id: 'owner-1' },
  role: 'owner' as 'owner' | 'staff',
  region: 'BR',
  userType: 'barber',
  companyId: 'owner-1',
  teamMemberId: 'pro-1',
  isAuthenticated: true,
  loading: false,
};

const deleteMutate = vi.fn();

const { mockOverview, mockHistory } = vi.hoisted(() => ({
  mockHistory: vi.fn(),
  mockOverview: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => AUTH,
}));

vi.mock('@/hooks/useFinance', () => ({
  useMonthlyHistory: () => mockHistory(),
  useFinanceDropdowns: () => ({ data: { services: [], clients: [], professionals: [] } }),
  useDeleteFinanceTransaction: () => ({ mutateAsync: deleteMutate, isPending: false }),
  useMarkExpenseAsPaid: () => ({ mutateAsync: vi.fn() }),
  useCreateFinanceRecord: () => ({ mutateAsync: vi.fn() }),
  useFinanceOverview: (...args: unknown[]) => mockOverview(...args),
}));

vi.mock('@/hooks/useSettings', () => ({
  useBusinessSettings: () => ({ data: { timezone: 'America/Sao_Paulo' } }),
}));

vi.mock('@/services/finance', async (orig) => {
  const actual = await orig<typeof import('../../services/finance')>();
  return {
    ...actual,
    fetchFinanceStats: vi.fn(),
  };
});

vi.mock('@/services/queue', () => ({
  fetchQueueCompletedCount: vi.fn().mockResolvedValue(0),
}));

vi.mock('@/components/HelpButtons', () => ({ InfoButton: () => null }));
vi.mock('@/components/CommissionsManagement', () => ({ CommissionsManagement: () => null }));
vi.mock('@/components/finance/FinanceCashflowChart', () => ({ FinanceCashflowChart: () => null }));
vi.mock('@/components/MonthlyHistory', () => ({ MonthlyHistory: () => <p>Histórico carregado</p> }));
vi.mock('@/hooks/useTenantLocale', () => ({
  useTenantLocale: () => ({ region: 'BR', currencyRegion: 'BR', currencySymbol: 'R$' }),
}));

function stats(transactions: unknown[]) {
  return {
    revenue: 80,
    expenses: 0,
    commissions_pending: 0,
    profit: 80,
    revenue_by_method: { pix: 80, mbway: 0, dinheiro: 0, cartao: 0 },
    pendingExpenses: 0,
    transactions,
  };
}

function mount(route = '/financeiro') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <Finance />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Finance — exclusão', () => {
  beforeEach(() => {
    AUTH.role = 'owner';
    mockHistory.mockReturnValue({ data: [], refetch: vi.fn() });
    AUTH.user = { id: 'owner-1' };
    deleteMutate.mockReset().mockResolvedValue({ ok: true, kind: 'manual' });
    const nowIso = new Date().toISOString();
    const txs = [
      {
        id: 'apt-1',
        created_at: nowIso,
        barber_name: 'Ana',
        professional_id: 'pro-1',
        client_name: 'Maria Silva',
        service_name: 'Corte',
        description: null,
        amount: 80,
        expense: 0,
        type: 'revenue',
        commission_paid: true,
        payment_method: 'pix',
        status: 'paid',
      },
      {
        id: 'fin-prod',
        created_at: nowIso,
        barber_name: 'Ana',
        professional_id: 'pro-1',
        client_name: 'Maria Silva',
        service_name: 'Pomada',
        description: 'Venda de produto: Pomada',
        amount: 40,
        expense: 0,
        type: 'revenue',
        commission_paid: false,
        payment_method: 'pix',
        status: 'paid',
      },
    ];
    mockOverview.mockReturnValue({
      data: { current: stats(txs), previous: stats([]), queueServed: 0 },
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('distingue erro do histórico vazio e permite tentar de novo', () => {
    const refetch = vi.fn();
    mockHistory.mockReturnValue({ isError: true, refetch });
    mount('/financeiro?tab=history');
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar o histórico');
    expect(screen.queryByText('Histórico carregado')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('distingue a primeira carga da atualização do histórico', () => {
    mockHistory.mockReturnValue({ isPending: true, refetch: vi.fn() });
    const first = mount('/financeiro?tab=history');
    expect(screen.getByText('Carregando histórico…')).toBeVisible();
    expect(screen.queryByText('Histórico carregado')).toBeNull();
    first.unmount();
    mockHistory.mockReturnValue({ data: [], isFetching: true, refetch: vi.fn() });
    mount('/financeiro?tab=history');
    expect(screen.getByText('Atualizando histórico…')).toBeVisible();
    expect(screen.getByText('Histórico carregado')).toBeVisible();
  });

  it('abre detalhes pelo botão da coluna de serviço sem aninhar excluir', () => {
    mount();
    const button = screen.getByRole('button', { name: /Corte.*Ver detalhes/ });
    expect(button.closest('tr')).not.toHaveAttribute('role', 'button');
    fireEvent.click(button);
    expect(screen.getByRole('dialog')).toHaveTextContent('Detalhes da entrada');
    expect(deleteMutate).not.toHaveBeenCalled();
  });

  it('dono vê Excluir e a confirmação do serviço', async () => {
    mount();
    await waitFor(() => expect(screen.getAllByTestId('finance-delete').length).toBeGreaterThan(0));
    expect(screen.getByText('Ações')).toBeInTheDocument();
    fireEvent.click(screen.getAllByTestId('finance-delete')[0]);
    expect(screen.getByTestId('finance-delete-confirm').textContent).toMatch(/remove o atendimento de Maria Silva/);
    expect(screen.getByTestId('finance-delete-confirm').textContent).not.toMatch(/barbearia|salão/i);
  });

  it('confirma só o produto e recarrega a lista sem código técnico no erro', async () => {
    deleteMutate.mockRejectedValueOnce({ code: 'PGRST202', message: 'Could not find the function public.delete_finance_transaction' });
    mount();
    await waitFor(() => expect(screen.getAllByText('Pomada').length).toBeGreaterThan(0));
    const deleteButtons = screen.getAllByTestId('finance-delete');
    fireEvent.click(deleteButtons[1]);
    expect(screen.getByTestId('finance-delete-confirm').textContent).toBe('Só o produto sai. O atendimento continua.');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByRole('alert').textContent).not.toMatch(/PGRST|#/);
  });

  it('staff não vê Excluir nem a coluna Ações em Meu financeiro (sem abas)', async () => {
    AUTH.role = 'staff';
    mount();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Meu financeiro' })).toBeInTheDocument());
    await waitFor(() => expect(screen.getAllByText('Corte').length).toBeGreaterThan(0));
    expect(screen.queryByTestId('finance-delete')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Excluir' })).toBeNull();
    expect(screen.queryByText('Ações')).toBeNull();
  });
});
