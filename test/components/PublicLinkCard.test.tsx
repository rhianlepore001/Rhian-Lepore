import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PublicLinkCard } from '../../components/PublicLinkCard';
import { copyTextToClipboard } from '../../utils/clipboard';

const showToast = vi.fn();
const share = vi.fn();
const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ userType: 'beauty', user: { id: 'demo-owner' } }),
}));
vi.mock('../../components/ui/Toast', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../../utils/clipboard', () => ({ copyTextToClipboard: vi.fn() }));

describe('PublicLinkCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    window.history.replaceState(null, '', '/#/demo/beauty/configuracoes/agendamento');
  });

  afterEach(() => {
    if (originalShare) Object.defineProperty(navigator, 'share', originalShare);
    else Reflect.deleteProperty(navigator, 'share');
    window.history.replaceState(null, '', '/');
    localStorage.clear();
  });

  it('mantém a cópia e a prévia na demo sem acionar o compartilhamento', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValueOnce(true);
    render(<PublicLinkCard businessSlug="studio-demo" />);
    const expected = window.location.origin + '/#/demo/beauty/book/studio-demo';
    expect(screen.getByRole('link', { name: /Visualizar/ })).toHaveAttribute('href', expected);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link' }));
    await screen.findByRole('button', { name: 'Link copiado' });
    expect(copyTextToClipboard).toHaveBeenCalledWith(expected);
    expect(share).not.toHaveBeenCalled();
    expect(localStorage.getItem('booking_visited_demo-owner')).toBe('true');
  });

  it('não copia nem marca a etapa como concluída ao cancelar o compartilhamento', async () => {
    share.mockRejectedValueOnce(new DOMException('Cancelado', 'AbortError'));
    render(<PublicLinkCard businessSlug="studio-demo" />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(copyTextToClipboard).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(localStorage.getItem('booking_visited_demo-owner')).toBeNull();
  });

  it('orienta a cópia manual quando a área de transferência falha', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValueOnce(false);
    render(<PublicLinkCard businessSlug="studio-demo" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link' }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.stringContaining('manualmente'), 'error'));
    expect(localStorage.getItem('booking_visited_demo-owner')).toBeNull();
  });

  it('omite a prévia, cópia e compartilhamento quando as reservas estão desativadas', () => {
    render(<PublicLinkCard businessSlug="studio-demo" publicBookingEnabled={false} />);
    expect(screen.getByText('Reservas online desativadas')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
