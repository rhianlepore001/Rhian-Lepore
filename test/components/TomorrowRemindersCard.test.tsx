import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TomorrowRemindersCard } from '../../components/agenda/TomorrowRemindersCard';
import type { TomorrowReminderRow } from '../../services/tomorrowReminders';

const showToast = vi.hoisted(() => vi.fn());
const openWhatsApp = vi.hoisted(() => vi.fn((_url: string) => true));
const templates = vi.hoisted(() => ({ current: {} as { appointment_reminder?: { enabled?: boolean } } }));
const auth = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'staff' }));
const api = vi.hoisted(() => ({
  listTomorrowAppointmentReminders: vi.fn(),
  markAppointmentWhatsAppReminder: vi.fn(),
  markAppointmentWhatsAppReminderKeepalive: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    companyId: 'company-1',
    businessName: 'Studio Aurora',
    fullName: 'Ana Dona',
    region: 'BR',
    userType: 'beauty',
    get role() { return auth.role; },
  }),
}));
vi.mock('../../components/ui/Toast', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../../hooks/useWhatsAppTemplates', () => ({
  useWhatsAppTemplates: () => ({ templates: templates.current }),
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
  reminded_by_name: null,
  last_sent_at: null,
};

function renderCard(selectedDate = new Date()) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TomorrowRemindersCard
        timeZone="America/Sao_Paulo"
        selectedDate={selectedDate}
        businessSlug="studio-aurora"
        enableSelfRescheduling
        cancelCutoffHours={2}
      />
    </QueryClientProvider>,
  );
}

async function openList() {
  fireEvent.click(await screen.findByRole('button', { name: 'Ver lista' }));
}

describe('TomorrowRemindersCard', () => {
  beforeEach(() => {
    window.location.hash = '';
    showToast.mockReset();
    openWhatsApp.mockReset();
    openWhatsApp.mockReturnValue(true);
    auth.role = 'owner';
    templates.current = {};
    api.listTomorrowAppointmentReminders.mockReset();
    api.markAppointmentWhatsAppReminder.mockReset();
    api.markAppointmentWhatsAppReminderKeepalive.mockReset();
    api.markAppointmentWhatsAppReminderKeepalive.mockResolvedValue(true);
  });

  it('esconde o cartão enquanto a lista ainda não existe no banco', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue(null);
    renderCard();
    await waitFor(() => expect(screen.queryByTestId('tomorrow-reminders')).not.toBeInTheDocument());
    expect(screen.queryByText('Nenhum atendimento amanhã')).not.toBeInTheDocument();
  });

  it('some quando o dia selecionado não é hoje', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    renderCard(yesterday);
    await waitFor(() => expect(api.listTomorrowAppointmentReminders).toHaveBeenCalled());
    expect(screen.queryByTestId('tomorrow-reminders')).not.toBeInTheDocument();
  });

  it('mostra o dia vazio numa linha', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([]);
    renderCard();
    expect(await screen.findByTestId('tomorrow-reminders-empty')).toHaveTextContent('Nenhum atendimento amanhã');
    expect(screen.queryByRole('button', { name: 'Ver lista' })).not.toBeInTheDocument();
  });

  it('na simulação abre os exemplos, com horário, serviço e status do lembrete', async () => {
    window.location.hash = '#/demo/beauty/agenda';
    api.listTomorrowAppointmentReminders.mockResolvedValue([
      { ...marina, client_name: 'Camila Santos', service: 'Mechas / Luzes', reminded_at: '2026-12-02T15:00:00.000Z', reminded_by_name: 'Marina Costa' },
      { ...marina, appointment_id: 'apt-helena', client_name: 'Helena Lima', service: 'Hidratação', appointment_time: '2026-12-03T17:00:00.000Z' },
      { ...marina, appointment_id: 'apt-renata', client_name: 'Renata Araújo', service: 'Escova', appointment_time: '2026-12-03T13:00:00.000Z' },
    ]);
    renderCard();
    expect(await screen.findByRole('button', { name: 'Ocultar lista' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Camila Santos')).toBeInTheDocument();
    expect(screen.getByText(/Mechas \/ Luzes/)).toBeInTheDocument();
    expect(screen.getByText(/Lembrado às/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lembrar Helena Lima no WhatsApp' })).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível carregar os lembretes')).not.toBeInTheDocument();
    window.location.hash = '';
  });

  it('começa recolhido e a lista abre pelo atalho', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    renderCard();
    const toggle = await screen.findByRole('button', { name: 'Ver lista' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle.className).toContain('rounded-lg');
    expect(screen.getByText('Lembretes de amanhã')).toHaveTextContent(/^Lembretes de amanhã$/);
    expect(screen.getByTestId('tomorrow-reminders-progress').className).toMatch(/text-xs/);
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
    expect(screen.queryByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const button = screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' });
    expect(button).toHaveTextContent('Lembrar');
    expect(button.className).toContain('bg-theme-accent');
    expect(screen.getByText('15:00')).toBeInTheDocument();
    expect(screen.queryByText(/02\/12/)).not.toBeInTheDocument();
  });

  it('deixa quem não tem WhatsApp fora do botão e da conta', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([
      { ...marina, client_phone: null, client_name: 'Bruno Semzap' },
    ]);
    renderCard();
    await openList();
    expect(screen.getByText('sem WhatsApp')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('tomorrow-reminders-progress')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum destes clientes tem WhatsApp.')).toBeInTheDocument();
  });

  it('abre a mensagem pronta e não conta o reenvio duas vezes', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    api.markAppointmentWhatsAppReminder.mockResolvedValue({
      appointment_id: marina.appointment_id,
      reminded_at: '2026-12-01T21:42:00.000Z',
      reminded_by: 'owner-1',
      last_sent_at: '2026-12-01T21:42:00.000Z',
      last_sent_by: 'owner-1',
    });
    renderCard();
    await openList();
    const button = screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' });
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
    fireEvent.click(button);
    expect(openWhatsApp).toHaveBeenCalledTimes(1);
    const url = new URL(openWhatsApp.mock.calls[0][0]);
    expect(url.pathname).toBe('/5511988880001');
    expect(url.searchParams.get('text')).toContain('Marina Silva');
    expect(url.searchParams.get('text')).toContain('15:00');
    expect(url.searchParams.get('text')).not.toContain('{');
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados'));
    expect(screen.getByText(/Lembrado às \d{2}:\d{2} · Ana Dona/)).toBeInTheDocument();
    expect(screen.getByTestId('tomorrow-reminders-all-done')).toHaveTextContent('Todos lembrados');
    const resend = screen.getByRole('button', { name: 'Reenviar lembrete para Marina Silva' });
    expect(resend).toHaveTextContent('Reenviar');
    expect(resend.className).toContain('bg-transparent');
    fireEvent.click(resend);
    expect(openWhatsApp).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(api.markAppointmentWhatsAppReminder).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados');
  });

  it('não marca quando o WhatsApp não abre', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    openWhatsApp.mockReturnValue(false);
    renderCard();
    await openList();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    expect(api.markAppointmentWhatsAppReminder).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
  });

  it('desfaz a conta se a marcação falha', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    api.markAppointmentWhatsAppReminder.mockRejectedValue(new Error('reminder_not_allowed'));
    renderCard();
    await openList();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    await waitFor(() => expect(showToast).toHaveBeenCalled());
    expect(screen.queryByText('reminder_not_allowed')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados'));
  });

  it('no iPhone atualiza a conta na hora e desfaz se o keepalive falha', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    let finishKeepalive: (saved: boolean) => void = () => {};
    api.markAppointmentWhatsAppReminderKeepalive.mockImplementation(
      () => new Promise((resolve) => { finishKeepalive = resolve; }),
    );
    openWhatsApp.mockImplementation((_url: string, _navigate?: (href: string) => void, options?: { beforeLeave?: () => void }) => {
      options?.beforeLeave?.();
      return true;
    });
    renderCard();
    await openList();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    expect(api.markAppointmentWhatsAppReminder).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados'));
    await act(async () => { finishKeepalive(false); });
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(
      'O WhatsApp abriu, mas o lembrete não ficou salvo. Toque de novo para tentar.',
      'warning',
    ));
    expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados');
  });

  it('recarrega a lista quando a pessoa volta para a agenda', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    renderCard();
    await screen.findByTestId('tomorrow-reminders-progress');
    const before = api.listTomorrowAppointmentReminders.mock.calls.length;
    fireEvent(window, new Event('focus'));
    await waitFor(() => expect(api.listTomorrowAppointmentReminders.mock.calls.length).toBeGreaterThan(before));
  });

  it('modelo desligado não oferece envio nem marca ninguém', async () => {
    templates.current = { appointment_reminder: { enabled: false } };
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    renderCard();
    expect(await screen.findByText('Desativado em Ajustes')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Mensagens do WhatsApp' });
    expect(link).toHaveAttribute('href', '#/configuracoes/whatsapp');
    await openList();
    expect(screen.queryByRole('button', { name: /Lembrar|Reenviar/ })).not.toBeInTheDocument();
    expect(screen.getByText('Marina Silva')).toBeInTheDocument();
    expect(api.markAppointmentWhatsAppReminder).not.toHaveBeenCalled();
    expect(openWhatsApp).not.toHaveBeenCalled();
  });

  it('profissional não vê o cartão quando o lembrete está desativado', async () => {
    auth.role = 'staff';
    templates.current = { appointment_reminder: { enabled: false } };
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    renderCard();
    await waitFor(() => expect(api.listTomorrowAppointmentReminders).toHaveBeenCalled());
    expect(screen.queryByTestId('tomorrow-reminders')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mensagens do WhatsApp' })).not.toBeInTheDocument();
  });

  it('busca a lista de novo quando o keepalive confirma a gravação', async () => {
    api.listTomorrowAppointmentReminders.mockResolvedValue([marina]);
    let finishKeepalive: (saved: boolean) => void = () => {};
    api.markAppointmentWhatsAppReminderKeepalive.mockImplementation(
      () => new Promise((resolve) => { finishKeepalive = resolve; }),
    );
    openWhatsApp.mockImplementation((_url: string, _navigate?: (href: string) => void, options?: { beforeLeave?: () => void }) => {
      options?.beforeLeave?.();
      return true;
    });
    renderCard();
    await openList();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' }));
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados'));
    api.listTomorrowAppointmentReminders.mockResolvedValueOnce([marina]);
    fireEvent(window, new Event('focus'));
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('0 de 1 lembrados'));
    api.listTomorrowAppointmentReminders.mockResolvedValue([{
      ...marina,
      reminded_at: '2026-12-01T21:42:00.000Z',
      reminded_by_name: 'Ana Dona',
    }]);
    await act(async () => { finishKeepalive(true); });
    await waitFor(() => expect(screen.getByTestId('tomorrow-reminders-progress')).toHaveTextContent('1 de 1 lembrados'));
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
