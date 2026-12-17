import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '@/components/Layout';
import { BugReportButton } from '@/components/BugReportButton';
import { useBrutalTheme } from '@/hooks/useBrutalTheme';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ role: 'owner', userType: 'beauty', businessName: 'Salão fictício' }),
}));
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ mode: 'dark' }) }));
vi.mock('@/hooks/useSettings', () => ({ useBusinessSettings: () => ({ data: {} }) }));
vi.mock('@/components/TrialStatusCard', () => ({ TrialStatusCard: () => null }));
vi.mock('@/components/PaywallModal', () => ({ PaywallModal: () => null }));
vi.mock('@/components/Header', () => ({ Header: () => null }));
vi.mock('@/lib/bugReport', () => ({ capturePageForBugReport: vi.fn() }));

function ThemeProbe() {
  const beauty = useBrutalTheme({ override: 'beauty' });
  const barber = useBrutalTheme({ override: 'barber' });
  return (
    <output>
      {[beauty, barber].map(({ theme, density, font, radius }) => (
        <span key={theme} data-testid={theme}>{[density.pagePadding, font.label, radius.card].join(' ')}</span>
      ))}
    </output>
  );
}

function renderPanel() {
  return render(
    <MemoryRouter initialEntries={['/agenda']}>
      <Layout>
        <ThemeProbe />
        <BugReportButton />
      </Layout>
    </MemoryRouter>,
  );
}

describe('Painel', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  it('unifica a densidade, a tipografia e o raio só durante o uso do painel', () => {
    const { unmount } = renderPanel();
    expect(document.body).toHaveAttribute('data-panel-active');
    expect(screen.getByTestId('beauty').textContent).toEqual(screen.getByTestId('barber').textContent);
    unmount();
    expect(document.body).not.toHaveAttribute('data-panel-active');
    render(<ThemeProbe />);
    expect(screen.getByTestId('beauty').textContent).not.toEqual(screen.getByTestId('barber').textContent);
  });

  it('abre a ajuda pelo teclado, navega com setas e devolve o foco ao fechar', () => {
    renderPanel();
    const trigger = screen.getByRole('button', { name: /Ajuda e reportar problema/ });
    fireEvent.click(trigger);
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(items[0], { key: 'ArrowUp' });
    expect(items[2]).toHaveFocus();
    fireEvent.keyDown(items[2], { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(items[0], { key: 'Escape' });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('mantém os atalhos em um menu secundário e permite fechar com Escape', async () => {
    renderPanel();
    const trigger = screen.getByRole('button', { name: 'Ações rápidas' });
    expect(trigger).not.toHaveClass('bg-theme-accent');
    expect(screen.queryByRole('button', { name: 'Novo agendamento' })).toBeNull();
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Ações rápidas' });
    expect(within(dialog).getByRole('button', { name: 'Nova transação' })).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  });

  it('identifica o destino atual no menu Mais', async () => {
    renderPanel();
    const trigger = screen.getByRole('button', { name: 'Mais opções' });
    fireEvent.click(trigger);
    const menu = screen.getByRole('dialog', { name: 'Menu de navegação' });
    expect(within(menu).getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  });

  it('sinaliza que o suporte externo está indisponível na demonstração', () => {
    window.history.replaceState(null, '', '/#/demo/beauty/agenda');
    const popup = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /Ajuda e reportar problema/ }));
    const support = screen.getByRole('menuitem', { name: /Falar com suporte/ });
    expect(support).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(support);
    expect(popup).not.toHaveBeenCalled();
  });
});
