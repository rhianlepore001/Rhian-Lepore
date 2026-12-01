import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TomorrowRemindersCard } from '../../components/agenda/TomorrowRemindersCard';
import type { TomorrowReminderRow } from '../../services/tomorrowReminders';

const showToast = vi.hoisted(() => vi.fn());
const openWhatsApp = vi.hoisted(() => vi.fn((_url: string) => true));
const api = vi.hoisted(() => ({
  listTomorrowAppointmentReminders: vi.fn(),
  markAppointmentWhatsAppReminder: vi.fn(),
  markAppointmentWhatsAppReminderKeepalive: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    companyId: 'company-1',
    businessName: 'Studio Aurora',
    region: 'BR',
    userType: 'beauty',
    role: 'owner',
  }),
}));
vi.mock('../../components/ui/Toast', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../../hooks/useWhatsAppTemplates', () => ({
  useWhatsAppTemplates: () => ({ templates: {} }),
}));
vi.mock('../../utils/openWhatsApp', () => ({ openWhatsApp }));
vi.mock('../../services/tomorrowReminders', () => api);

const marina: TomorrowReminderRow = {
  appointment_id: 'apt-marina',
  appointment_time: '2026-12-02T18:00:00.000Z',
  status: 'Confirmed',
  client_name: 'Marina Silva',
  client_phone: '(11) 98888-0001',
  dependent_id: null,
  attendee_name: null,
  service: 'Corte e barba',
  professional_id: 'pro-1',
  professional_name: 'Dani',
  reminded_at: null,
  reminded_by: null,
  last_sent_at: null,
};

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TomorrowRemindersCard
        timeZone="America/Sao_Paulo"
        businessSlug="studio-aurora"
        enableSelfRescheduling
        cancelCutoffHours={2}
      />
    </QueryClientProvider>,
  );
}

describe('TomorrowRemindersCard', () => {
  beforeEach(() => {
    showToast.mockReset();
    openWhatsApp.mockReset();
    openWhatsApp.mockReturnValue(true);
    api.listTomorrowAppointmentReminders.mockReset();
    api.markAppointmentWhatsAppReminder.mockReset();
  });

  it('esconde o cartão enquanto a lista ainda não existe no banco', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue(null);
    renderCard();
    await waitFor(() => expect(screen.queryByTestId('tomorrow-reminders')).not.toBeInTheDocument());
    expect(screen.queryByText('Nenhum atendimento amanhã')).not.toBeInTheDocument();
  });

  it('mostra o dia vazio', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([]);
    renderCard();
    expect(await screen.findByTestId('tomorrow-reminders-empty')).toHaveTextContent('Nenhum atendimento amanhã');
  });

  it('deixa quem não tem WhatsApp fora do botão e da conta', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([
      { ...marina, client_phone: null, client_name: 'Bruno Semzap' },
    ]);
    renderCard();
    expect(await screen.findByText('sem WhatsApp')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('tomorrow-reminders-progress')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum destes clientes tem WhatsApp.')).toBeInTheDocument();
  });

  it('abre a mensagem pronta e não conta o reenvio duas vezes', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    api.markAppointmentWhatsAppReminder.mockResolvedValue({
      appointment_id: marina.appointment_id,
      reminded_at: '2026-12-01T23:00:00.000Z',
      reminded_by: 'owner-1',
      last_sent_at: '2026-12-01T23:00:00.000Z',
      last_sent_by: 'owner-1',
    });
    renderCard();
    const button = await screen.findByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' });
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
    fireEvent.click(button);
    expect(openWhatsApp).toHaveBeenCalledTimes(1);
    const url = new URL(openWhatsApp.mock.calls[0][0]);
    expect(url.pathname).toBe('/5511988880001');
    expect(url.searchParams.get('text')).toContain('Marina Silva');
    expect(url.searchParams.get('text')).toContain('15:00');
    expect(url.searchParams.get('text')).not.toContain('{');
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados'));
    fireEvent.click(screen.getByRole('button', { name: 'Reenviar lembrete para Marina Silva' }));
    expect(openWhatsApp).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(api.markAppointmentWhatsAppReminder).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados');
  });

  it('não marca quando o WhatsApp não abre', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    openWhatsApp.mockReturnValue(false);
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    expect(api.markAppointmentWhatsAppReminder).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
  });

  it('desfaz a conta se a marcação falha', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    api.markAppointmentWhatsAppReminder.mockRejectedValue(new Error('reminder_not_allowed'));
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    await waitFor(() => expect(showToast).toHaveBeenCalled());
    expect(screen.queryByText('reminder_not_allowed')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados'));
  });

  it('mostra o erro sem o texto do banco e tenta de novo', async () => {
    api.listTomorrowAppointmentReminders
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValueOnce([]);
    renderCard();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os lembretes');
    expect(screen.queryByText('db down')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByTestId('tomorrow-reminders-empty')).toBeInTheDocument();
  });

  it('mostra o carregamento antes da lista', async () => {
    let resolveList: (rows: TomorrowReminderRow[]) => void = () => {};
    api.listTomorrowAppointmentReminders.mockImplementation(
      () => new Promise((resolve) => { resolveList = resolve; }),
    );
    renderCard();
    expect(screen.getByTestId('tomorrow-reminders-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('tomorrow-reminders-empty')).not.toBeInTheDocument();
    await act(async () => { resolveList([]); });
    expect(await screen.findByTestId('tomorrow-reminders-empty')).toBeInTheDocument();
  });
});
