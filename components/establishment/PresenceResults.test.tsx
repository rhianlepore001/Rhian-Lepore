import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PresenceResults } from './PresenceResults';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }));
const props = {
  region: 'BR' as const,
  published: true,
  slug: 'casa-ficticia',
  reviewConfigured: false,
  linkChanged: false,
  bookingAvailable: true,
  onCopy: vi.fn(),
  onSetup: vi.fn(),
};
const core = {
  action: 'booking',
  total: 6,
  linked: 2,
  bookings: 3,
  completed: 2,
  links: { google: 2 },
  declared: { passing: 1 },
  first: 1,
  returning: 2,
  conflicts: 0,
  paid: 1,
  revenue: 40,
  review_configured: false,
};
const report = (n = 0, days = 30, now = Date.now()) => ({
  views: n,
  booking: 0,
  whatsapp: 0,
  directions: 0,
  sources: { google: 0, instagram: 0, qr: 0, other: 0, unknown: n },
  limited: false,
  as_of: new Date(now).toISOString(),
  since: new Date(now - days * 86400000).toISOString(),
});
function responses(traffic: unknown, results: unknown = core) {
  rpc.mockImplementation(async (name) => ({ data: name === 'presence_traffic' ? traffic : results, error: null }));
}
const region = () => screen.getByRole('region', { name: 'Atividade do site' });
beforeEach(() => {
  vi.clearAllMocks();
  responses(report());
});
it('não consulta rascunhos', () => {
  render(<PresenceResults {...props} published={false} />);
  expect(rpc).not.toHaveBeenCalled();
  expect(screen.queryByText(/atendimentos/i)).toBeNull();
});
it('zero autorizações não permite deduzir zero tráfego e não apaga o Core', async () => {
  render(<PresenceResults {...props} />);
  expect(await screen.findByText('Nenhuma abertura registrada')).toBeVisible();
  expect(region()).toHaveTextContent(/permissão/i);
  expect(screen.getByText(/2 de 6/)).toBeVisible();
  expect(screen.getByRole('link', { name: /Testar sem contar/ })).toHaveAttribute(
    'href',
    '/#/site/casa-ficticia?teste=1',
  );
  fireEvent.click(screen.getByText('Copiar link do site para o Google'));
  expect(props.onCopy).toHaveBeenCalledTimes(1);
});
it.each([
  null,
  {},
  report(1, 7),
  { ...report(), views: -1 },
  { ...report(), as_of: 'sem data' },
  { ...report(4), sources: { google: 8 } },
])('falha fechada para tráfego inválido %j', async (traffic) => {
  responses(traffic);
  render(<PresenceResults {...props} />);
  expect(await screen.findByText(/Atividade indisponível/)).toBeVisible();
  expect(screen.queryByText('Nenhuma abertura registrada')).toBeNull();
  expect(screen.getByText(/2 de 6/)).toBeVisible();
  responses(report(2));
  fireEvent.click(within(region()).getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('2 aberturas')).toBeVisible();
});
it('mantém o contato fora do Core indisponível e informa o limite', async () => {
  responses({ ...report(2), limited: true, whatsapp: 1 }, null);
  render(<PresenceResults {...props} />);
  expect(await screen.findByText('2 aberturas')).toBeVisible();
  expect(region()).toHaveTextContent(/Contagem parcial/);
  expect(region()).toHaveTextContent(/WhatsApp/);
  expect(screen.getByText(/Atendimentos indisponíveis/)).toBeVisible();
  expect(region()).not.toHaveTextContent(/%|venda|conversão/i);
});
it('retém somente a resposta do filtro selecionado e nunca filtra a receita', async () => {
  let resolve!: (x: unknown) => void;
  rpc.mockImplementation((name, args) =>
    name !== 'presence_traffic'
      ? Promise.resolve({ data: core })
      : args.p_days === 7
        ? Promise.resolve({ data: report(1, 7) })
        : new Promise((done) => {
            resolve = done;
          }),
  );
  render(<PresenceResults {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: '7 dias' }));
  expect(await screen.findByText('1 abertura')).toBeVisible();
  await act(async () => resolve({ data: report(100) }));
  expect(region()).toHaveTextContent('1 abertura');
  expect(screen.getByText('Últimos 30 dias')).toBeVisible();
  expect(rpc.mock.calls.filter(([key]) => key === 'presence_results')).toHaveLength(1);
});
it('não trata resultado defasado como zero confirmado', async () => {
  responses(report(0, 30, Date.now() - 3600000));
  render(<PresenceResults {...props} />);
  expect(await screen.findByText(/Dados atrasados/)).toBeVisible();
  expect(screen.queryByText('Nenhuma abertura registrada')).toBeNull();
});

it('mantém os atendimentos via link visíveis após mudança para atendimento presencial', async () => {
  responses(report(2), { ...core, action: 'visit' });
  render(<PresenceResults {...props} />);
  expect(await screen.findByText('2 atendimentos concluídos com link identificado.')).toBeVisible();
  expect(screen.getByText('1 de 6')).toBeVisible();
});
