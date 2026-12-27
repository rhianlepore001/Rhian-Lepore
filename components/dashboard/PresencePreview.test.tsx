import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PresencePreview } from './PresencePreview';

const { auth, rpc, demo } = vi.hoisted(() => ({ auth: vi.fn(), rpc: vi.fn(), demo: vi.fn() }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: auth }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('../../lib/demo/mode', () => ({ isDemoMode: demo }));

const owner = { user: { id: 'alex' }, role: 'owner', companyId: 'A', loading: false, isAuthenticated: true };
const empty = { views: 0, booking: 0, whatsapp: 0, directions: 0, linked: 0, limited: false };
const full = { ...empty, views: 27, linked: 4 };
const card = () => screen.queryByRole('region', { name: /Presença/i });
const toggle = () => screen.getByRole('button', { name: /Presença/i });

function mount() {
  const client = new QueryClient({defaultOptions:{queries:{refetchOnWindowFocus:false}}});
  const tree = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter><PresencePreview /></MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(tree());
  return { ...view, refresh: () => view.rerender(tree()), client };
}

beforeEach(() => {
  auth.mockReturnValue(owner);
  demo.mockReturnValue(false);
  rpc.mockReset().mockResolvedValue({ data: full, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Presença no Início', () => {
  it.each([
    { role: 'staff' }, { role: undefined }, { loading: true }, { companyId: null },
    { user: null }, { user: { id: '' } }, { isAuthenticated: false },
  ])('nem consulta nem ocupa espaço em %j', patch => {
    auth.mockReturnValue({ ...owner, ...patch });
    expect(mount().container).toBeEmptyDOMElement();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('não consulta na simulação', () => {
    demo.mockReturnValue(true);
    expect(mount().container).toBeEmptyDOMElement();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    null, empty, { ...empty, limited: true }, { views: 1 },
    { ...full, views: '3' }, { ...full, linked: -1 }, { ...full, booking: 0.5 },
  ])('oculta sem sinal positivo confirmado ou resposta inválida %j', async data => {
    rpc.mockResolvedValue({ data, error: null });
    const view = mount();
    await waitFor(() => expect(view.client.isFetching()).toBe(0));
    expect(rpc.mock.calls).toEqual([['presence_summary']]);
    expect(view.container).toBeEmptyDOMElement();
  });

  it.each([
    ['views', /abertura.*consentimento/i],
    ['booking', /clique.*agendar/i],
    ['whatsapp', /clique.*WhatsApp/i],
    ['directions', /clique.*como chegar/i],
    ['linked', /atendimento.*concluído.*link/i],
  ] as const)('exibe %s isolado e a limitação, sem inferir venda', async (metric, label) => {
    rpc.mockResolvedValue({ data: { ...empty, [metric]: 1, limited: true } });
    mount();
    await screen.findByRole('region', { name: /Presença/i });
    expect(card()).toHaveTextContent(label);
    expect(card()).toHaveTextContent(/dados parciais/i);
    expect(card()).not.toHaveTextContent(/venda|conversão|visitantes|faturamento|%/i);
    expect(card()).not.toHaveTextContent(/\b0\b/);
  });

  it('prefere atendimentos com link e aberturas e não soma os contadores', async () => {
    rpc.mockResolvedValue({ data: { ...full, booking: 3, whatsapp: 8, directions: 2 } });
    mount();
    await screen.findByRole('region', { name: /Presença/i });
    expect(card()).toHaveTextContent(/4 atendimentos concluídos.*link/i);
    expect(card()).toHaveTextContent(/27 aberturas.*consentimento/i);
    expect(card()).not.toHaveTextContent(/\b13\b|dados parciais/i);
    expect(screen.getByRole('link', { name: /detalhes/i })).toHaveAttribute('href', '/configuracoes/meu-site?aba=presenca');
    expect(document.getElementById(toggle().getAttribute('aria-controls')!)).toBeVisible();
  });

  it('descarta a resposta tardia da empresa anterior e limpa no logout', async () => {
    let finish!: (response: unknown) => void;
    rpc.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const view = mount();
    expect(view.container).toBeEmptyDOMElement();
    auth.mockReturnValue({ ...owner, companyId: 'B' });
    view.refresh();
    expect(view.container).toBeEmptyDOMElement();
    await screen.findByRole('region', { name: /Presença/i });
    await act(async () => finish({ data: { ...empty, views: 991 } }));
    expect(card()).toHaveTextContent('27');
    expect(card()).not.toHaveTextContent('991');
    auth.mockReturnValue({ ...owner, isAuthenticated: false });
    view.refresh();
    expect(view.container).toBeEmptyDOMElement();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('não reapresenta dados antigos na volta se o site foi desligado ou a rede falhou', async () => {
    const view = mount();
    await screen.findByRole('region', { name: /Presença/i });
    for (const result of [{ data: null }, { error: { message: 'indisponível' }, data: full }]) {
      auth.mockReturnValue({ ...owner, loading: true });
      view.refresh();
      expect(view.container).toBeEmptyDOMElement();
      rpc.mockResolvedValueOnce(result);
      auth.mockReturnValue(owner);
      view.refresh();
      expect(view.container).toBeEmptyDOMElement();
      await waitFor(() => expect(view.client.isFetching()).toBe(0));
      expect(view.container).toBeEmptyDOMElement();
    }
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  it('segrega a preferência por dono e empresa sem gravar os indicadores', async () => {
    const view = mount();
    await screen.findByRole('region', { name: /Presença/i });
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.length).toBe(1);
    expect(JSON.stringify(localStorage)).not.toContain('27');
    for (const profile of [{ ...owner, companyId: 'B' }, { ...owner, user: { id: 'bia' } }, owner]) {
      auth.mockReturnValue(profile);
      view.refresh();
      expect(view.container).toBeEmptyDOMElement();
      await screen.findByRole('region', { name: /Presença/i });
      expect(toggle()).toHaveAttribute('aria-expanded', profile === owner ? 'false' : 'true');
    }
  });

  it('mantém o controle utilizável com armazenamento bloqueado', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    mount();
    await screen.findByRole('region', { name: /Presença/i });
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
  });
});

it('remove o cartão ao voltar de outra aba após despublicar', async () => {
  mount();
  await waitFor(() => expect(card()).toBeVisible());
  rpc.mockResolvedValue({ data: null, error: null });
  try {
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await waitFor(() => expect(card()).toBeNull());
  } finally {
    focusManager.setFocused(undefined);
  }
});
