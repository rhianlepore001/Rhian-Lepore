import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { isDemoMode } from '../../lib/demo/mode';
import { createDemoClient } from '../../lib/demo/client';

beforeEach(() => { window.location.hash = '#/demo/barber/agenda'; });

describe('isolamento da simulação', () => {
  it.each(['#/demo', '#/demo/', '#/demo/beauty', '#/demo/barber/agenda', '#/demo?tour=1'])('reconhece %s', hash => {
    expect(isDemoMode(hash)).toBe(true);
  });
  it.each(['', '#/', '#/demonstracao', '#/demo-outro', '#/agenda', '#/book/demo-barbearia-corte-fino'])('exclui %s', hash => {
    expect(isDemoMode(hash)).toBe(false);
  });
  it('não cria cliente real ao importar nem ao consultar a demo', async () => {
    vi.mocked(createClient).mockClear();
    const { supabase } = await import('../../lib/supabase');
    const result = await supabase.from('services').select('*');
    expect(result.data?.length).toBeGreaterThan(0);
    expect(createClient).not.toHaveBeenCalled();
    expect(() => (supabase as any).supabaseUrl).toThrow(/simulação/i);
  });
  it('falha fechado para RPC, tabela, storage e método desconhecidos', () => {
    const client = createDemoClient();
    expect(() => client.rpc('unknown_rpc')).toThrow(/simulação/i);
    expect(() => client.from('unknown_table')).toThrow(/simulação/i);
    expect(() => (client as any).storage.from('photos').upload('x')).toThrow(/simulação/i);
    expect(() => (client.from('services') as any).unknown()).toThrow(/simulação/i);
  });
  it('isola tenants e reinicia o seed em um novo cliente', async () => {
    const first = createDemoClient();
    await first.from('clients').insert({ name: 'Só em memória' });
    expect((await first.from('clients').select('*')).data.some((c: any) => c.name === 'Só em memória')).toBe(true);
    window.location.hash = '#/demo/beauty';
    expect((await first.from('clients').select('*')).data.some((c: any) => c.name === 'Só em memória')).toBe(false);
    window.location.hash = '#/demo/barber';
    expect((await createDemoClient().from('clients').select('*')).data.some((c: any) => c.name === 'Só em memória')).toBe(false);
  });
  it('reavalia o hash em referências guardadas, sem encaminhar para produção', async () => {
    const { supabase } = await import('../../lib/supabase');
    const from = supabase.from;
    window.location.hash = '#/demo/beauty';
    expect((await from('profiles').select('*').single()).data.business_name).toBe('Studio Aurora');
  });
});

it('mantém a navegação interna e os links públicos dentro da simulação', async () => {
  const { demoPath } = await import('../../lib/demo/mode');
  expect(demoPath('/financeiro/performance?compare=1')).toBe('/demo/barber/financeiro/performance?compare=1');
  expect(demoPath('/book/simulacao-barber')).toBe('/demo/barber/book/simulacao-barber');
  expect(demoPath('/demo/barber/agenda')).toBe('/demo/barber/agenda');
});

it('encerra conexões reais ao entrar na demo por pushState', async () => {
  const { supabase, syncSupabaseMode } = await import('../../lib/supabase');
  window.location.hash = '#/agenda';
  await supabase.auth.getSession();
  const real = vi.mocked(createClient).mock.results.at(-1)?.value as any;
  real.auth.stopAutoRefresh = vi.fn();
  real.auth.startAutoRefresh = vi.fn();
  real.removeAllChannels = vi.fn();
  window.history.pushState(null, '', '/#/demo/barber');
  syncSupabaseMode();
  expect(real.auth.stopAutoRefresh).toHaveBeenCalledOnce();
  expect(real.removeAllChannels).toHaveBeenCalledOnce();
  window.history.pushState(null, '', '/#/login');
  syncSupabaseMode();
  expect(real.auth.startAutoRefresh).toHaveBeenCalledOnce();
});

describe('início da simulação', () => {
  it('mantém o próximo atendimento de hoje mesmo no fim da tarde', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T23:05:00.000Z'));
    const { createDemoSeed } = await import('../../lib/demo/seed');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    for (const niche of ['barber', 'beauty'] as const) {
      const soon = createDemoSeed(niche).appointments.filter(row => (
        row.status === 'Confirmed'
        && new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(row.appointment_time)) === today
        && new Date(row.appointment_time).getTime() >= Date.now() - 20 * 60_000
      ));
      expect(soon.length, niche).toBeGreaterThanOrEqual(2);
      expect(soon.every(row => row.clients?.name && row.service)).toBe(true);
    }
    vi.useRealTimers();
  });
});

describe('dica do início na simulação', () => {
  it('calcula a variação da semana sem chamar o backend', async () => {
    vi.mocked(createClient).mockClear();
    const client = createDemoClient();
    const { data, error } = await client.rpc('get_dashboard_stats', { p_user_id: 'demo' });
    expect(error).toBeNull();
    expect(typeof data.weekly_growth).toBe('number');
    expect(Number.isFinite(data.weekly_growth)).toBe(true);
    const { dailyTipText } = await import('../../components/dashboard/DailyTipCard');
    expect(dailyTipText(data.weekly_growth)).toEqual(expect.stringMatching(/agenda|horários/i));
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe('lembretes de amanhã na simulação', () => {
  it('mostra 3 clientes de amanhã do nicho, com horário, serviço e status, sem rede', async () => {
    vi.mocked(createClient).mockClear();
    window.location.hash = '#/demo/barber/agenda';
    const { listTomorrowAppointmentReminders } = await import('../../services/tomorrowReminders');
    const barber = await listTomorrowAppointmentReminders();
    expect(createClient).not.toHaveBeenCalled();
    expect(barber).toHaveLength(3);
    expect(barber?.map(row => row.client_name)).toEqual(['Bruno Santos', 'Leonardo Dias', 'Felipe Lima']);
    expect(barber?.map(row => row.service)).toEqual(['Sobrancelha', 'VIP (Corte + Barba + Sobrancelha)', 'Pigmentação']);
    expect(barber?.every(row => row.appointment_time && row.professional_name)).toBe(true);
    expect(barber?.filter(row => row.reminded_at).map(row => row.client_name)).toEqual(['Bruno Santos']);
    expect(barber?.filter(row => !row.reminded_at)).toHaveLength(2);

    window.location.hash = '#/demo/beauty/agenda';
    const beauty = await listTomorrowAppointmentReminders();
    expect(beauty?.map(row => row.client_name)).toEqual(['Camila Santos', 'Sofia Dias', 'Helena Lima']);
    expect(beauty?.map(row => row.service)).toEqual(['Mechas / Luzes', 'Escova', 'Hidratação']);
    expect(beauty?.filter(row => row.reminded_at)).toHaveLength(1);
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe('vitrine de produtos na demonstração', () => {
  it('retorna apenas produtos ativos e com estoque sem expor custo nem estoque exato', async () => {
    const client = createDemoClient();
    const { data: allProducts } = await client.rpc('get_checkout_products_v1', { p_include_inactive: true });
    expect(allProducts.length).toBeGreaterThanOrEqual(6);
    expect(allProducts.some((p: any) => p.stock_quantity === 0)).toBe(true);
    expect(allProducts.some((p: any) => p.is_active === false)).toBe(true);

    const { data: publicCatalog } = await client.rpc('get_public_products_catalog', { p_business_id: 'any' });
    expect(publicCatalog.length).toBe(4);
    for (const item of publicCatalog) {
      expect(Object.keys(item).sort()).toEqual(['description', 'id', 'image_url', 'name', 'sale_price']);
      expect(item.image_url).toMatch(/^\/demo\/barbearia\/produto-/);
    }

    await client.from('business_settings').upsert({ user_id: allProducts[0].company_id, public_products_enabled: false }, { onConflict: 'user_id' });
    const { data: disabledCatalog } = await client.rpc('get_public_products_catalog', { p_business_id: 'any' });
    expect(disabledCatalog).toEqual([]);
  });

  it('suporta upload e remoção em memória no bucket product_images mantendo outros buckets bloqueados', async () => {
    const client = createDemoClient();
    const bucket = client.storage.from('product_images');
    const blob = new Blob(['demo'], { type: 'image/webp' });
    const uploaded = await bucket.upload('company-1/foto.webp', blob);
    expect(uploaded.error).toBeNull();
    const { data } = bucket.getPublicUrl('company-1/foto.webp');
    expect(data.publicUrl).toBeTruthy();
    const removed = await bucket.remove(['company-1/foto.webp']);
    expect(removed.error).toBeNull();
  });
});
