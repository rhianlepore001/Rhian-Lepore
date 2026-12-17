import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AgendaResourceGrid, type AgendaGridAppointment } from '../../components/agenda/AgendaResourceGrid';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ userType: 'barber' }) }));

const members = [{ id: 'm1', name: 'Mario Silva' }];
const apt = (status: string, time = '08:00'): AgendaGridAppointment => ({
  id: `a-${status}-${time}`,
  clientName: 'Aline',
  service: 'Corte',
  appointment_time: `2026-01-05T${time}:00`,
  price: 45,
  status,
  professional_id: 'm1',
});

function setup(appointments: AgendaGridAppointment[]) {
  const onEmptySlotClick = vi.fn();
  const onSelectAppointment = vi.fn();
  render(
    <AgendaResourceGrid
      members={members}
      allMembers={members}
      appointments={appointments}
      timeSlots={['08:00', '08:30']}
      showUnassigned={false}
      currencyRegion="BR"
      selectedProfessionalIds={[]}
      onSelectAll={vi.fn()}
      onToggleProfessional={vi.fn()}
      onSelectAppointment={onSelectAppointment}
      onEmptySlotClick={onEmptySlotClick}
    />,
  );
  const slot = (time: string) => document.querySelector(`[data-testid="agenda-col-m1"] [data-agenda-slot="${time}"]`) as HTMLElement;
  return { onEmptySlotClick, onSelectAppointment, slot };
}

describe('AgendaResourceGrid — falta/cancelado liberam o horário', () => {
  it('NoShow: card continua visível e o "+" do mesmo horário aparece ao lado', async () => {
    const { onEmptySlotClick, onSelectAppointment, slot } = setup([apt('NoShow')]);
    const plus = within(slot('08:00')).getByRole('button', { name: 'Novo agendamento às 08:00 com Mario Silva' });
    expect(plus).toHaveAttribute('data-freed-slot', 'true');
    expect(plus.className).toContain('w-1/2');
    expect(screen.getByTestId('agenda-col-m1').className).toContain('min-w-24');
    await userEvent.click(plus);
    expect(onEmptySlotClick).toHaveBeenCalledWith('m1', '08:00');
    const chip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
    expect(chip).toHaveAttribute('data-frees-slot', 'true');
    await userEvent.click(chip);
    expect(onSelectAppointment).toHaveBeenCalled();
  });

  it('Cancelled também libera', () => {
    const { slot } = setup([apt('Cancelled')]);
    expect(within(slot('08:00')).getByRole('button', { name: /Novo agendamento às 08:00/ })).toBeInTheDocument();
  });

  it.each(['Confirmed', 'Pending', 'Completed'])('%s continua ocupando o horário (sem "+")', (status) => {
    const { slot } = setup([apt(status)]);
    expect(within(slot('08:00')).queryByRole('button', { name: /Novo agendamento às 08:00/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Aline — Corte às 08:00/ })).not.toHaveAttribute('data-frees-slot');
  });

  it('falta + agendamento ativo no mesmo horário: continua ocupado', () => {
    const { slot } = setup([apt('NoShow'), { ...apt('Confirmed'), id: 'a-active' }]);
    expect(within(slot('08:00')).queryByRole('button', { name: /Novo agendamento às 08:00/ })).toBeNull();
  });

  it('horário vazio segue com o "+" normal (largura total)', () => {
    const { slot } = setup([apt('NoShow')]);
    const plus = within(slot('08:30')).getByRole('button', { name: /Novo agendamento às 08:30/ });
    expect(plus).not.toHaveAttribute('data-freed-slot');
  });

  it('falta + agendamento ativo no MESMO horário: ativo por cima (z maior, depois no DOM) e ambos clicáveis', async () => {
    const noShow = apt('NoShow');
    const active = { ...apt('Confirmed'), id: 'a-new', clientName: 'Bruno' };
    const { onSelectAppointment } = setup([active, noShow]); // ordem da API não importa
    const noShowChip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
    const activeChip = screen.getByRole('button', { name: /Bruno — Corte às 08:00/ });
    // ativo: z-[2], começa depois da faixa da falta; falta: z-[1], faixa estreita à esquerda
    expect(activeChip.className).toMatch(/\bz-\[2\]/);
    expect(activeChip.className).toMatch(/\bleft-\[33%\]/);
    expect(noShowChip.className).toMatch(/\bz-\[1\]/);
    expect(noShowChip.className).toMatch(/\bright-\[68%\]/);
    expect(activeChip.className).toContain('left-1/2');
    expect(noShowChip.className).toContain('right-1/2');
    expect(activeChip).toHaveAttribute('data-shares-slot', 'true');
    expect(noShowChip.compareDocumentPosition(activeChip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(activeChip);
    expect(onSelectAppointment).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a-new' }));
    await userEvent.click(noShowChip);
    expect(onSelectAppointment).toHaveBeenLastCalledWith(expect.objectContaining({ id: noShow.id }));
  });

  it('agendamento ativo sozinho continua com largura total e z-[2]', () => {
    setup([apt('Confirmed')]);
    const chip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
    expect(chip.className).toMatch(/\bleft-0\.5\b/);
    expect(chip.className).toMatch(/\bz-\[2\]/);
    expect(chip).not.toHaveAttribute('data-shares-slot');
  });

  describe('nits do review (#97) — revisto no D1: passado também aceita encaixe', () => {
    it('falta + cancelado no mesmo horário: o "+" continua', async () => {
      const { slot, onEmptySlotClick } = setup([apt('NoShow'), apt('Cancelled')]);
      const plus = within(slot('08:00')).getByRole('button', { name: /Novo agendamento às 08:00/ });
      expect(plus).toHaveAttribute('data-freed-slot', 'true');
      await userEvent.click(plus);
      expect(onEmptySlotClick).toHaveBeenCalledWith('m1', '08:00');
    });

    it('falta + cancelado: a falta fica estreita (faixa do "+")', () => {
      setup([apt('NoShow'), { ...apt('Cancelled'), clientName: 'Bruno' }]);
      const noShowChip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
      expect(noShowChip).not.toHaveAttribute('data-full-width');
      expect(noShowChip.className).toMatch(/\bright-\[40%\]/);
    });

    it('falta sozinha: continua estreita, com o "+" ao lado (nunca largura total)', () => {
      const { slot } = setup([apt('NoShow')]);
      const chip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
      expect(chip).not.toHaveAttribute('data-full-width');
      expect(chip.className).toMatch(/\bright-\[40%\]/);
      expect(within(slot('08:00')).getByRole('button', { name: /Novo agendamento às 08:00/ })).toBeInTheDocument();
    });

    it('falta + agendamento ativo no mesmo horário: continua lado a lado', () => {
      setup([apt('NoShow'), { ...apt('Confirmed'), id: 'a-new', clientName: 'Bruno' }]);
      const noShowChip = screen.getByRole('button', { name: /Aline — Corte às 08:00/ });
      expect(noShowChip).not.toHaveAttribute('data-full-width');
      expect(noShowChip.className).toMatch(/\bright-\[68%\]/);
    });
  });
});
