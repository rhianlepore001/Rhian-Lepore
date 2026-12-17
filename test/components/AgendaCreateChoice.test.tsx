import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AgendaCreateChoice } from '../../components/agenda/AgendaCreateChoice';

vi.mock('../../hooks/useBrutalTheme', () => ({
  useBrutalTheme: () => ({
    colors: { text: '', textMuted: '', textSecondary: '', border: '', card: '', divider: '' },
    accent: { text: '', border: '', bgDim: '' },
    radius: { button: '' },
    classes: { label: '' },
  }),
}));

vi.mock('../../components/ui/Modal', () => ({
  Modal: ({
    open, title, children,
  }: { open: boolean; title?: string; children: React.ReactNode }) => (
    open ? <div><h2>{title}</h2>{children}</div> : null
  ),
}));

describe('AgendaCreateChoice', () => {
  it.each([true, false])('mantém o bloqueio secundário conforme a permissão %s', async canBlock => {
    const onBlock = vi.fn();
    render(
      <AgendaCreateChoice open onClose={vi.fn()} onBlockAgenda={onBlock} canBlock={canBlock}>
        <button>Histórico</button>
      </AgendaCreateChoice>,
    );
    expect(screen.getByRole('button', { name: 'Histórico' })).toBeVisible();
    expect(screen.queryByText('Novo atendimento')).toBeNull();
    const block = screen.queryByRole('button', { name: 'Bloquear agenda' });
    expect(Boolean(block)).toBe(canBlock);
    if (block) await userEvent.click(block);
    expect(onBlock).toHaveBeenCalledTimes(canBlock ? 1 : 0);
  });
});
