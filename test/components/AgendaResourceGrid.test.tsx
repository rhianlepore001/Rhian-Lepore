import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AgendaResourceGrid,
  type AgendaGridAppointment,
  type AgendaGridMember,
} from '../../components/agenda/AgendaResourceGrid';

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ userType: 'barber' }),
}));

const members: AgendaGridMember[] = [
  { id: 'm1', name: 'Mario Silva' },
  { id: 'm2', name: 'Rhian' },
];

const timeSlots = ['08:00', '08:30'];

const baseAppointments: AgendaGridAppointment[] = [
  {
    id: 'a1',
    clientName: 'Cliente Assinado',
    service: 'Corte',
    appointment_time: '2026-01-05T08:00:00',
    price: 50,
    status: 'confirmed',
    professional_id: 'm1',
  },
  {
    id: 'a2',
    clientName: 'Cliente Livre',
    service: 'Barba',
    appointment_time: '2026-01-05T08:30:00',
    price: 30,
    status: 'pending',
    professional_id: null,
  },
];

function setup(overrides?: Partial<React.ComponentProps<typeof AgendaResourceGrid>>) {
  const onSelectAppointment = vi.fn();
  const onEmptySlotClick = vi.fn();
  const onSelectAll = vi.fn();
  const onToggleProfessional = vi.fn();
  const props: React.ComponentProps<typeof AgendaResourceGrid> = {
    members,
    allMembers: members,
    appointments: baseAppointments,
    timeSlots,
    showUnassigned: true,
    currencyRegion: 'BR',
    selectedProfessionalIds: [],
    selfMemberId: 'm1',
    onSelectAll,
    onToggleProfessional,
    onSelectAppointment,
    onEmptySlotClick,
    ...overrides,
  };
  const utils = render(<AgendaResourceGrid {...props} />);
  return { ...utils, onSelectAppointment, onEmptySlotClick, onSelectAll, onToggleProfessional };
}

describe('AgendaResourceGrid', () => {
  it('renderiza a grade e uma coluna por colaborador', () => {
    setup();
    expect(screen.getByTestId('agenda-resource-grid')).toBeInTheDocument();
    expect(screen.getByTestId('agenda-col-m1')).toBeInTheDocument();
    expect(screen.getByTestId('agenda-col-m2')).toBeInTheDocument();
  });

  it('mostra o primeiro nome de cada colaborador no cabeçalho', () => {
    setup();
    expect(screen.getByTestId('agenda-filter-all')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Horário')).toBeNull();
    expect(screen.getByText('Você')).toBeInTheDocument();
    expect(screen.getByText('Rhian')).toBeInTheDocument();
    expect(screen.getByText('MS')).toBeInTheDocument();
  });

  it('clique em Todos e no colaborador dispara o filtro do cabeçalho', async () => {
    const { onSelectAll, onToggleProfessional } = setup({
      members: [members[0]],
      selectedProfessionalIds: ['m1'],
    });
    await userEvent.click(screen.getByTestId('agenda-filter-all'));
    expect(onSelectAll).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByTestId('agenda-filter-m1'));
    expect(onToggleProfessional).toHaveBeenCalledWith('m1');
  });

  it('com filtro ativo mostra só a coluna selecionada e ação Adicionar', async () => {
    const { onToggleProfessional } = setup({
      members: [members[0]],
      selectedProfessionalIds: ['m1'],
      showUnassigned: false,
    });
    expect(screen.getByTestId('agenda-col-m1')).toBeInTheDocument();
    expect(screen.queryByTestId('agenda-col-m2')).toBeNull();
    expect(screen.getByTestId('agenda-col-add')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('agenda-filter-add'));
    expect(screen.getByTestId('agenda-add-menu')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('agenda-add-m2'));
    expect(onToggleProfessional).toHaveBeenCalledWith('m2');
  });

  it('estreita o gutter de Todos/horários e dá respiro nas colunas', () => {
    setup();
    const gutter = document.querySelector('[data-agenda-gutter="true"]') as HTMLElement;
    expect(gutter.className).toMatch(/(^|\s)w-11(\s|$)/);
    expect(gutter.className).toMatch(/(^|\s)md:w-12(\s|$)/);
    expect(gutter.className).not.toMatch(/(^|\s)w-16(\s|$)/);
    expect(screen.getByTestId('agenda-filter-all').className).toMatch(/px-0\.5/);
    expect(screen.getByTestId('agenda-filter-m1').className).toMatch(/(^|\s)px-1 md:px-2(\s|$)/);
  });

  it('não usa snap CSS no scroller da grade', () => {
    setup();
    const root = screen.getByTestId('agenda-resource-grid');
    expect(root).not.toHaveStyle({ scrollPaddingLeft: '4rem' });
    expect(root.className).not.toMatch(/snap-x/);
    expect(root.className).not.toMatch(/snap-mandatory/);
  });

  it('clique em slot vazio dispara onEmptySlotClick com profissional + horário', async () => {
    const { onEmptySlotClick } = setup();
    const button = screen.getByRole('button', { name: /08:00.*Rhian/ });
    expect(button.className).toMatch(/\binset-0\b/);
    await userEvent.click(button);
    expect(onEmptySlotClick).toHaveBeenCalledWith('m2', '08:00');
  });

  it('mantém altura fixa nas células com e sem agendamento', () => {
    setup();
    const slots = document.querySelectorAll('[data-agenda-slot]');
    expect(slots.length).toBeGreaterThan(0);
    slots.forEach((slot) => {
      expect(slot.className).toMatch(/(^|\s)h-12 md:h-14(\s|$)/);
      expect(slot.className).not.toMatch(/min-h-12/);
      expect(slot.className).not.toMatch(/min-h-14/);
    });
  });

  it('posiciona o card do agendamento em overlay sem esticar a célula', () => {
    setup();
    const card = screen.getByRole('button', { name: /Cliente Assinado/ });
    expect(card.className).toMatch(/\babsolute\b/);
    expect(card.style.height).toContain('--agenda-slot-h');
    expect(card).toHaveAttribute('data-agenda-span', '1');
  });

  it('agendamento de 60 min cobre dois slots e esconde o + no horário coberto', () => {
    setup({
      appointments: [
        {
          ...baseAppointments[0],
          duration_minutes: 60,
        },
      ],
      showUnassigned: false,
    });
    const card = screen.getByRole('button', { name: /Cliente Assinado/ });
    expect(card).toHaveAttribute('data-agenda-span', '2');
    expect(card.style.height).toContain('* 2');
    expect(screen.queryByRole('button', { name: /08:30.*Mario/ })).toBeNull();
    expect(screen.getByRole('button', { name: /08:30.*Rhian/ })).toBeInTheDocument();
  });

  it('clique no card de agendamento dispara onSelectAppointment', async () => {
    const { onSelectAppointment } = setup();
    const card = screen.getByRole('button', { name: /Cliente Assinado/ });
    await userEvent.click(card);
    expect(onSelectAppointment).toHaveBeenCalledTimes(1);
    expect(onSelectAppointment.mock.calls[0][0]).toMatchObject({ id: 'a1' });
    expect(card.className).toMatch(/agenda-event-chip/);
    expect(card.className).not.toMatch(/shadow-lite-glass/);
    expect(card.className).not.toMatch(/hover:brightness-110/);
  });

  it('mostra agendamento não atribuído na primeira coluna quando showUnassigned', () => {
    setup({ showUnassigned: true });
    expect(screen.getByText('Cliente Livre')).toBeInTheDocument();
    expect(screen.getAllByText('Não atribuído').length).toBeGreaterThan(0);
  });

  it('não limita a altura da grade com max-h', () => {
    setup();
    const root = screen.getByTestId('agenda-resource-grid');
    expect(root.className).not.toMatch(/max-h-/);
  });

  it('rola só na horizontal — a altura segue os horários', () => {
    setup();
    const root = screen.getByTestId('agenda-resource-grid');
    expect(root.className).toMatch(/overflow-x-auto/);
    expect(root.className).toMatch(/max-w-full/);
    expect(root.className).not.toMatch(/(^|\s)overflow-auto(\s|$)/);
    expect(root.className).not.toMatch(/overflow-y-auto/);
    expect(root.className).not.toMatch(/flex-1/);
    expect(root.className).not.toMatch(/min-h-0/);
    expect(root.className).not.toMatch(/overscroll-contain/);
    expect(root.className).not.toMatch(/snap-x/);
    expect(root.className).not.toMatch(/snap-mandatory/);
  });

  it('não usa classes hidden / md:hidden na raiz', () => {
    setup();
    const root = screen.getByTestId('agenda-resource-grid');
    expect(root.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(root.className).not.toMatch(/md:hidden/);
  });
});
