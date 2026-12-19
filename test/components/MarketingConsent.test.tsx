import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketingConsent } from '@/components/MarketingConsent';
import { metaTracker } from '@/lib/metaTracking';
import { readConsent } from '@/lib/marketingConsent';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: false, loading: false }),
}));
vi.mock('@/lib/metaTracking', () => ({
  isMetaRoute: (path: string) => ['/login', '/register', '/landing'].includes(path),
  setMetaScope: vi.fn(),
  metaTracker: { pageView: vi.fn(), lead: vi.fn(), startRegistration: vi.fn() },
}));

describe('MarketingConsent', () => {
  beforeEach(() => localStorage.clear());
  it('offers equal accept/refuse controls, persists refusal and allows changing it', () => {
    render(<MemoryRouter initialEntries={['/login']}><MarketingConsent /></MemoryRouter>);
    const banner = screen.getByRole('region', { name: 'Cookies e privacidade' });
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveTextContent('Usamos cookies para o site funcionar e, com a sua permissão, para entender como você chegou até nós e melhorar nossa comunicação. Você pode recusar sem perder nenhuma função.');
    expect(banner).toHaveTextContent('Altere quando quiser em Preferências de cookies. Política de Privacidade');
    expect(banner.textContent).not.toMatch(/Meta|API de Conversões|LGPD/);
    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(readConsent()).toBe('rejected');
    fireEvent.click(screen.getByRole('button', { name: 'Preferências de cookies' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(readConsent()).toBe('accepted');
  });
  it('does not emit Lead when opening the registration page', () => {
    localStorage.setItem('agendix:marketing-consent:v1', JSON.stringify({
      choice: 'accepted', version: 1, savedAt: Date.now(),
    }));
    render(<MemoryRouter initialEntries={['/register']}><MarketingConsent /></MemoryRouter>);
    expect(metaTracker.lead).not.toHaveBeenCalled();
  });
  it('is available on the privacy page without enabling page tracking there', () => {
    render(<MemoryRouter initialEntries={['/privacidade']}><MarketingConsent /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade');
  });
  it('reserva espaço apenas para avisos flutuantes', () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 180 } as DOMRect);
    const { unmount } = render(<MemoryRouter initialEntries={['/privacidade']}><MarketingConsent /></MemoryRouter>);
    expect(document.documentElement.style.getPropertyValue('--cookie-space')).toBe('180px');
    unmount();
    expect(document.documentElement.style.getPropertyValue('--cookie-space')).toBe('');
    spy.mockRestore();
  });
  it('na landing o aviso fica compacto e mantém recusar, aceitar e a privacidade', () => {
    render(<MemoryRouter initialEntries={['/landing']}><MarketingConsent /></MemoryRouter>);
    const banner = screen.getByRole('region', { name: 'Cookies e privacidade' });
    expect(banner).toHaveClass('cookie-banner-compact');
    expect(banner).toHaveTextContent('Recusar');
    expect(screen.getByRole('button', { name: 'Aceitar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade');
    expect(banner.className).not.toMatch(/min-h-11|sm:pt-5|md:p-6/);
  });
  it.each(['/login', '/register'])('mantém consentimento no fluxo em %s e restaura o foco', route => {
    render(<MemoryRouter initialEntries={[route]}><MarketingConsent /></MemoryRouter>);
    expect(screen.getByRole('region')).not.toHaveClass('fixed');
    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    const button = screen.getByRole('button', { name: 'Preferências de cookies' });
    expect(button).toHaveFocus();
    expect(button.closest('.access-consent')).not.toBeNull();
    expect(document.documentElement.style.getPropertyValue('--cookie-space')).toBe('');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Recusar' })).toHaveFocus();
  });
});
