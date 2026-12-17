import React from 'react';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Agenda } from '../../pages/Agenda';
import { queryClient as appQueryClient } from '../../lib/queryClient';
import { invalidateAgendaStaticData } from '../../lib/agendaStaticInvalidation';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'fictional-owner' }, companyId: 'fictional-company', region: 'BR', role: 'owner', userType: 'barber' }) }));
vi.mock('../../components/ui/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../hooks/useSettings', () => ({ useBusinessSettings: () => ({ data: { timezone: 'America/Sao_Paulo', machine_fee_enabled: false, debit_fee_percent: 0, credit_fee_percent: 0 } }) }));
vi.mock('../../hooks/useAgendaBlocks', () => ({ useAgendaBlocks: () => ({ data: [] }), useCreateAgendaBlock: () => ({}), useDeleteAgendaBlock: () => ({}) }));
vi.mock('../../hooks/useWhatsAppTemplates', () => ({ useWhatsAppTemplates: () => ({ templates: {}, isEnabled: () => true, render: () => '' }) }));
vi.mock('../../hooks/useAppTour', () => ({ useAppTour: vi.fn() }));
vi.mock('../../hooks/usePendingPublicBookingsLive', () => ({ usePendingPublicBookingsLive: vi.fn() }));
vi.mock('../../hooks/useStaffAppointmentPermission', () => ({ useStaffAppointmentPermission: () => ({ lockProfessionalToSelf: false, canEdit: () => true }) }));
const checkoutProps: { current: any } = { current: null };
vi.mock('../../components/CheckoutModal', () => ({ CheckoutModal: (props: any) => { checkoutProps.current = props; return null; } }));
vi.mock('../../components/agenda/AgendaBlockForm', () => ({ AgendaBlockForm: () => null }));
vi.mock('../../components/agenda/AgendaResourceGrid', () => ({ AgendaResourceGrid: () => null }));
vi.mock('../../components/agenda/AgendaDayScroller', () => ({ AgendaDayScroller: () => null }));
vi.mock('../../components/agenda/AgendaPublicLinkBar', () => ({ AgendaPublicLinkBar: () => null }));
const wizardProps: { current: any } = { current: null };
vi.mock('../../components/AppointmentWizard', () => ({ AppointmentWizard: (props: any) => { wizardProps.current = props; return null; } }));

const calls: string[] = [];
const rpcCalls: string[] = [];

function Driver() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/agenda?date=2026-12-16')}>Próximo dia</button>;
}

const count = (table: string) => calls.filter(t => t === table).length;
const snapshot = () => ({
  appointments: count('appointments'),
  services: count('services'),
  clients: count('clients'),
  service_categories: count('service_categories'),
  team_roster: rpcCalls.filter(name => name === 'get_team_roster_v1').length,
  profiles: count('profiles'),
  business_settings: count('business_settings'),
  pending_public_bookings: rpcCalls.filter(n => n === 'list_company_pending_public_bookings').length,
});

describe('Agenda: requisições na montagem e na troca de dia', () => {
  beforeEach(() => {
    checkoutProps.current = null;
    wizardProps.current = null;
    calls.length = 0;
    rpcCalls.length = 0;
    vi.mocked(supabase.from).mockImplementation(((table: string) => {
      calls.push(table);
      const query: any = {
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
        single: () => Promise.resolve({ data: { business_name: 'Empresa Fictícia' }, error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      };
      for (const m of ['select', 'eq', 'neq', 'gte', 'lte', 'lt', 'gt', 'in', 'order', 'not', 'limit', 'is']) query[m] = () => query;
      return query;
    }) as any);
    vi.mocked(supabase.rpc).mockImplementation(((name: string) => {
      rpcCalls.push(name);
      const data = name === 'get_team_roster_v1'
        ? [{ id: 'pro-fictional', name: 'Profissional Fictício', active: true }]
        : [];
      return Promise.resolve({ data, error: null });
    }) as any);
  });

  it.each(['/agenda', '/agenda?new=true', '/agenda?clientId=c1&service=Corte'])('prioriza cadastrar o profissional sem equipe em %s', async entry => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [], error: null } as any);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}><Agenda /></MemoryRouter></QueryClientProvider>);
    expect(wizardProps.current).toBeNull();
    expect(await screen.findByRole('button', { name: 'Adicionar profissional' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Novo Agendamento' })).toBeNull();
    expect(screen.getByText(/Sou eu quem atende/)).toBeVisible();
    expect(wizardProps.current).toBeNull();
  });

  it('abre o assistente pelo atalho do Início quando há profissional', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/agenda?new=true']}><Agenda /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(wizardProps.current?.teamMembers?.[0]?.id).toBe('pro-fictional'));
  });

  it.each([true, false])('não oferece falso vazio se a busca falhar (primeira carga %s) e permite tentar de novo', async firstLoad => {
    let fail = firstLoad;
    const original = vi.mocked(supabase.from).getMockImplementation()!;
    vi.mocked(supabase.from).mockImplementation(((table: string) => {
      const query: any = original(table);
      if (table === 'appointments') {
        query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(
          fail ? { data: null, error: new Error('Failed to fetch') } : { data: [], error: null },
        ).then(resolve);
      }
      return query;
    }) as any);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/agenda?date=2026-12-15']}><Driver /><Agenda /></MemoryRouter></QueryClientProvider>);
    if (!firstLoad) {
      await screen.findByText(/Nenhum agendamento neste dia/);
      fail = true;
      fireEvent.click(screen.getByText('Próximo dia'));
    }
    const retry = await screen.findByRole('button', { name: 'Tentar novamente' });
    expect(screen.queryByText(/Nenhum agendamento neste dia/)).toBeNull();
    expect(screen.queryByText('Carregando agenda...')).toBeNull();
    fail = false;
    fireEvent.click(retry);
    await screen.findByText(/Nenhum agendamento neste dia/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('abre o assistente com cliente e serviço ativos do CRM e limpa o contexto ao sair', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const original = vi.mocked(supabase.from).getMockImplementation()!;
    vi.mocked(supabase.from).mockImplementation(((table: string) => {
      const query: any = original(table);
      if (table === 'clients' || table === 'services') {
        const data = table === 'clients' ? [{ id: 'c1', name: 'Cliente de teste' }]
          : [{ id: 's1', name: 'Corte', active: true, price: 42, duration_minutes: 30 }];
        query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve);
      }
      return query;
    }) as any);
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/agenda?clientId=c1&service=Corte']}><Agenda /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(wizardProps.current).toMatchObject({ initialClientId: 'c1', initialServiceId: 's1' }));
    act(() => wizardProps.current.onClose());
    fireEvent.click(screen.getByRole('button', { name: 'Novo Agendamento' }));
    expect(wizardProps.current.initialClientId).toBeUndefined();
    expect(wizardProps.current.initialServiceId).toBeUndefined();
  });

  it('abre o fechamento com duração agendada ao faturar um atendimento atrasado', async () => {
    const overdue = { id: 'atrasado-1', client_id: 'client-1', clients: { name: 'Cliente Exemplo', phone: '11999999999' }, service: 'Corte', appointment_time: '2025-01-01T12:00:00Z', duration_minutes: 45, price: 50, status: 'Confirmed', professional_id: 'pro-fictional' };
    vi.mocked(supabase.from).mockImplementation(((table: string) => {
      let isOverdue = false;
      const result = () => ({ data: table === 'appointments' && isOverdue ? [overdue] : [], error: null });
      const query: any = {
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve),
        single: () => Promise.resolve({ data: { business_name: 'Empresa Fictícia' }, error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      };
      for (const method of ['select', 'eq', 'neq', 'gte', 'lte', 'gt', 'in', 'order', 'not', 'limit', 'is']) query[method] = () => query;
      query.lt = () => { isOverdue = true; return query; };
      return query;
    }) as any);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/agenda?filter=overdue']}><Agenda /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /faturar/i }));
    await waitFor(() => expect(checkoutProps.current?.appointment).toMatchObject({ id: 'atrasado-1', duration_minutes: 45 }));
    expect(vi.mocked(supabase.rpc)).not.toHaveBeenCalledWith('complete_appointment', expect.anything());
  });

  it('busca cada dado uma única vez ao abrir e só os dados do dia ao trocar de dia', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/agenda?date=2026-12-15']}><Driver /><Agenda /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.queryByText('Carregando agenda...')).not.toBeInTheDocument());
    await new Promise(r => setTimeout(r, 50));

    expect(snapshot()).toEqual({
      appointments: 1, services: 1, clients: 1, service_categories: 1,
      team_roster: 1, profiles: 1, business_settings: 0, pending_public_bookings: 1,
    });

    expect(count('team_members')).toBe(0);
    expect(supabase.rpc).toHaveBeenCalledWith('get_team_roster_v1', {
      p_company_id: 'fictional-company', p_include_inactive: false,
    });
    const before = snapshot();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
    await waitFor(() => expect(count('appointments')).toBe(before.appointments + 1));
    await new Promise(r => setTimeout(r, 50));
    const after = snapshot();
    expect({
      appointments: after.appointments - before.appointments,
      services: after.services - before.services,
      clients: after.clients - before.clients,
      service_categories: after.service_categories - before.service_categories,
      team_roster: after.team_roster - before.team_roster,
      profiles: after.profiles - before.profiles,
      business_settings: after.business_settings - before.business_settings,
      pending_public_bookings: after.pending_public_bookings - before.pending_public_bookings,
    }).toEqual({ appointments: 1, services: 0, clients: 0, service_categories: 0, team_roster: 0, profiles: 0, business_settings: 0, pending_public_bookings: 0 });
  });

  it('cadastrar cliente pela Agenda invalida só a lista de clientes; concluir o wizard recarrega o dia', async () => {
    appQueryClient.clear();
    render(<QueryClientProvider client={appQueryClient}><MemoryRouter initialEntries={['/agenda?date=2026-12-15']}><Agenda /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.queryByText('Carregando agenda...')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Novo Agendamento' }));
    const choice = screen.queryByTestId('agenda-choice-new-appointment');
    if (choice) fireEvent.click(choice);
    await waitFor(() => expect(wizardProps.current).not.toBeNull());
    const before = snapshot();
    wizardProps.current.onRefreshClients();
    await waitFor(() => expect(count('clients')).toBe(before.clients + 1));
    expect(count('services')).toBe(before.services);
    expect(snapshot().team_roster).toBe(before.team_roster);

    const mid = snapshot();
    await wizardProps.current.onSuccess(new Date(2026, 11, 15, 10, 0), { id: 'apt-1', professionalId: 'pro-fictional' });
    await waitFor(() => expect(count('appointments')).toBeGreaterThan(mid.appointments));
    expect(count('services')).toBe(mid.services);
  });

  it('mudanças feitas em outras telas (CRM, serviços, categorias, equipe) recarregam a Agenda aberta', async () => {
    appQueryClient.clear();
    render(<QueryClientProvider client={appQueryClient}><MemoryRouter initialEntries={['/agenda?date=2026-12-15']}><Agenda /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.queryByText('Carregando agenda...')).not.toBeInTheDocument());
    const cases: Array<[Parameters<typeof invalidateAgendaStaticData>[1], keyof ReturnType<typeof snapshot>]> = [
      ['clients', 'clients'], ['dependents', 'clients'], ['services', 'services'],
      ['categories', 'service_categories'], ['team', 'team_roster'],
    ];
    for (const [entity, request] of cases) {
      const before = snapshot();
      await invalidateAgendaStaticData('fictional-company', entity);
      await waitFor(() => expect(snapshot()[request]).toBe(before[request] + 1));
      expect(count('appointments')).toBe(before.appointments);
    }
    // Outra empresa não afeta esta Agenda.
    const before = snapshot();
    await invalidateAgendaStaticData('other-company', 'clients');
    expect(count('clients')).toBe(before.clients);
  });
});
