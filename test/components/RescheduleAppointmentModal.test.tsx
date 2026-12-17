import type { WhatsAppTemplateKey, WhatsAppTemplateOverride, WhatsAppTemplateVars, WhatsAppTheme, TemplateVariant } from '../../utils/whatsappTemplates';
const messageOverrides = vi.hoisted(() => ({} as Partial<Record<WhatsAppTemplateKey, WhatsAppTemplateOverride>>));
vi.mock('../../hooks/useWhatsAppTemplates', async () => {
  const { renderWhatsAppTemplate } = await import('../../utils/whatsappTemplates');
  return { useWhatsAppTemplates: () => ({ templates: messageOverrides, isEnabled: (key: WhatsAppTemplateKey) => messageOverrides[key]?.enabled !== false, render: (key: WhatsAppTemplateKey, theme: WhatsAppTheme, vars: WhatsAppTemplateVars, variant?: TemplateVariant) => renderWhatsAppTemplate(key, theme, vars, variant, messageOverrides[key]) }) };
});

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const showToast = vi.fn();
const rpc = vi.fn();
const open = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'owner-1' }, companyId: 'owner-1', region: 'PT', businessName: 'Negócio Exemplo' }),
}));
vi.mock('../../hooks/useBrutalTheme', () => ({
  useBrutalTheme: () => ({
    colors: { text: 'text', textMuted: 'muted', inputBg: '', inputBorder: '', divider: 'div', card: '', overlay: '' },
    accent: { text: 'acc', bg: '', bgDim: '', borderDim: '' },
    classes: { modalContainer: '', modalHeader: '', label: '' },
    status: { warning: 'warn' },
    radius: { input: '' },
    isBeauty: false,
  }),
}));
vi.mock('../../components/ui', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../../components/ui/Button', () => ({
  Button: ({
    children, onClick, disabled, loading, ...rest
  }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean } & Record<string, unknown>) => (
    <button type="button" onClick={onClick} disabled={disabled || !!loading} {...rest}>{children}</button>
  ),
}));
vi.mock('../../components/ui/Modal', () => ({
  Modal: ({ open: isOpen, title, children, footer }: {
    open: boolean; title?: string; children: React.ReactNode; footer?: React.ReactNode;
  }) => (isOpen ? <div data-testid="reschedule-modal"><h2>{title}</h2>{children}{footer}</div> : null),
}));
vi.mock('../../components/appointment/ScheduleSelection', () => ({
  ScheduleSelection: ({
    selectedTime, setSelectedTime, selectedProId, setSelectedProId, lockProfessional,
  }: {
    selectedTime: string;
    setSelectedTime: (t: string) => void;
    selectedProId: string;
    setSelectedProId: (id: string) => void;
    lockProfessional?: boolean;
  }) => (
    <div>
      <button type="button" onClick={() => setSelectedTime('10:30')}>slot-10:30</button>
      <button type="button" onClick={() => setSelectedTime('00:30')}>slot-00:30</button>
      <button type="button" onClick={() => setSelectedTime('13:00')}>slot-13:00</button>
      <button type="button" onClick={() => setSelectedProId('pro-2')} disabled={!!lockProfessional}>pro-2</button>
      <span data-testid="lock-pro">{String(!!lockProfessional)}</span>
      <span data-testid="sel-time">{selectedTime}</span>
      <span data-testid="sel-pro">{selectedProId}</span>
    </div>
  ),
}));
vi.mock('../../hooks/useAgendaBlocks', () => ({ useAgendaBlocks: () => ({ data: [] }) }));
vi.mock('../../utils/rescheduleOccupancy', () => ({
  fetchRescheduleOccupancy: vi.fn().mockResolvedValue([]),
}));

import { fetchRescheduleOccupancy } from '../../utils/rescheduleOccupancy';
import { RescheduleAppointmentModal } from '../../components/agenda/RescheduleAppointmentModal';
import { RESCHEDULE_OCCUPANCY_ERROR } from '../../utils/rescheduleCopy';
import { WhatsAppHandoffHost, clearWhatsAppHandoff } from '../../components/whatsapp/WhatsAppHandoff';
import { act } from '@testing-library/react';

const handoffHref = () => screen.getByRole('link', { name: /Abrir WhatsApp/ }).getAttribute('href')!;

const appointment = {
  id: 'apt-1',
  clientName: 'Cliente Exemplo',
  clientPhone: '000000000',
  professional_id: 'pro-1',
  appointment_time: '2000-08-23T05:00:00.000Z',
  duration_minutes: 30,
  status: 'Confirmed',
  service: 'Serviço Exemplo',
};

const teamMembers = [
  { id: 'pro-1', name: 'Profissional Exemplo' },
  { id: 'pro-2', name: 'Outra Profissional' },
];

const renderModal = (props: Partial<React.ComponentProps<typeof RescheduleAppointmentModal>> = {}) => render(
  <RescheduleAppointmentModal
    open
    appointment={appointment}
    teamMembers={teamMembers}
    shopTimeZone="Europe/Lisbon"
    businessHours={null}
    onClose={vi.fn()}
    onSuccess={vi.fn()}
    {...props}
  />,
);

describe('RescheduleAppointmentModal', () => {
  beforeEach(() => {
    delete messageOverrides.reschedule;
    vi.clearAllMocks();
    vi.mocked(fetchRescheduleOccupancy).mockResolvedValue([]);
    rpc.mockResolvedValue({ data: { success: true }, error: null });
    vi.stubGlobal('open', open);
    act(() => clearWhatsAppHandoff());
  });

  it('envia o texto salvo com nome puro do cliente', async () => {
    messageOverrides.reschedule = { message_key: 'reschedule', enabled: true, body: 'Oi {cliente}, remarcamos para {hora}.' };
    renderModal();
    render(<WhatsAppHandoffHost />);
    fireEvent.click(screen.getByText('slot-10:30'));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('reschedule-confirm'));
    // iPhone: depois do await da RPC, nada de window.open; a pessoa toca no link.
    await waitFor(() => expect(new URL(handoffHref()).searchParams.get('text')).toBe('Oi Cliente Exemplo, remarcamos para 10:30.'));
    expect(open).not.toHaveBeenCalled();
  });

  it('desligada não mostra caixa de aviso nem abre WhatsApp', async () => {
    messageOverrides.reschedule = { message_key: 'reschedule', enabled: false, body: 'Não enviar' };
    renderModal();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('slot-10:30'));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('reschedule-confirm'));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Horário remarcado.', 'success'));
    expect(open).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: /Abrir WhatsApp/ })).toBeNull();
  });

  it('mostra Atual e desabilita confirmar sem mudança (R-09)', async () => {
    renderModal();
    expect(screen.getByText('Remarcar horário')).toBeInTheDocument();
    expect(screen.getByTestId('reschedule-current').textContent).toMatch(/Atual:.*23\/08\/2000 às 06:00 com Profissional Exemplo/);
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('não mostra aviso de passado enquanto a seleção é o horário atual', async () => {
    renderModal({ now: new Date('2030-01-01T12:00:00.000Z') });
    expect(screen.queryByTestId('reschedule-past-note')).toBeNull();
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('aviso de passado (R-08) ao escolher horário já ocorrido', async () => {
    renderModal({
      appointment: { ...appointment, appointment_time: new Date().toISOString() },
      now: new Date('2030-01-01T12:00:00.000Z'),
    });
    fireEvent.click(screen.getByText('slot-00:30'));
    expect(screen.getByTestId('reschedule-past-note').textContent).toBe(
      'Esse horário já passou — use para lançar um atendimento que já aconteceu.',
    );
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('escopo own trava o seletor de profissional', async () => {
    renderModal({ lockProfessional: true });
    expect(screen.getByTestId('lock-pro').textContent).toBe('true');
    expect(screen.getByText('pro-2')).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('WhatsApp marcado por padrão quando o cliente tem telefone', async () => {
    renderModal();
    expect(screen.getByLabelText('Avisar o cliente no WhatsApp')).toBeChecked();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('WhatsApp escondido quando o cliente não tem telefone', async () => {
    renderModal({ appointment: { ...appointment, clientPhone: '' } });
    expect(screen.queryByLabelText('Avisar o cliente no WhatsApp')).toBeNull();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('sucesso chama RPC, toast Horário remarcado. e abre wa.me', async () => {
    const onSuccess = vi.fn();
    renderModal({ onSuccess });
    render(<WhatsAppHandoffHost />);
    fireEvent.click(screen.getByText('slot-10:30'));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('reschedule-confirm'));
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(rpc.mock.calls[0][0]).toBe('reschedule_appointment');
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Horário remarcado.', 'success'));
    expect(onSuccess).toHaveBeenCalled();
    expect(handoffHref()).toContain('https://wa.me/');
    expect(open).not.toHaveBeenCalled();
  });

  it('mostra erro inline acima de confirmar, limpa no retry e some no sucesso', async () => {
    const busy = 'Esse horário já está ocupado na agenda de Profissional Exemplo. Escolha outro.';
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: busy, hint: 'reschedule_slot_busy' } })
      .mockResolvedValueOnce({ data: { success: true }, error: null });
    renderModal();
    fireEvent.click(screen.getByText('slot-10:30'));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('reschedule-confirm'));
    expect(await screen.findByTestId('reschedule-inline-error')).toHaveTextContent(busy);
    expect(showToast).not.toHaveBeenCalled();
    expect(screen.getByTestId('sel-time').textContent).toBe('');
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    expect(screen.queryByTestId('reschedule-summary')).toBeNull();
    fireEvent.click(screen.getByText('slot-13:00'));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    fireEvent.click(screen.getByTestId('reschedule-confirm'));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Horário remarcado.', 'success'));
    expect(screen.queryByTestId('reschedule-inline-error')).toBeNull();
  });

  it('ignora uma resposta atrasada do profissional anterior', async () => {
    let finish!: (value: []) => void;
    vi.mocked(fetchRescheduleOccupancy)
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce([{
        appointment_time: '2000-08-23T09:30:00Z', duration_minutes: 30, professional_id: 'pro-2', status: 'Confirmed',
      }]);
    renderModal();
    fireEvent.click(screen.getByText('pro-2'));
    fireEvent.click(screen.getByText('slot-10:30'));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    await act(async () => finish([]));
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    fireEvent.click(screen.getByText('slot-13:00'));
    expect(screen.getByTestId('reschedule-confirm')).toBeEnabled();
  });

  it('mostra nota quando a ocupação falha ao carregar', async () => {
    vi.mocked(fetchRescheduleOccupancy).mockRejectedValueOnce(new Error('network'));
    renderModal();
    expect(await screen.findByTestId('reschedule-occupancy-error')).toHaveTextContent(RESCHEDULE_OCCUPANCY_ERROR);
    fireEvent.click(screen.getByText('slot-10:30'));
    expect(screen.getByTestId('reschedule-confirm')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(screen.getByTestId('reschedule-confirm')).toBeEnabled());
    expect(screen.queryByTestId('reschedule-occupancy-error')).toBeNull();
  });
});
