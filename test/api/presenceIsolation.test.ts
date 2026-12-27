import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/site-seo';
import { publicBrowserDefines } from '../../scripts/publicBrowserEnv';
import { safeImageUrl } from '../../lib/establishment/model';
import { extractSiteLogoPath } from '../../services/establishmentPhotos';

const live = 'https://lcqwrngscsziysyfhpfj.supabase.co';
const stage = 'https://uiprvnhhkpacqvtofstq.supabase.co';
const preview = 'casa-test.vercel.app';
const env = {
  VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview', VERCEL_URL: preview,
  VITE_SUPABASE_URL: stage, SUPABASE_URL: stage, VITE_SUPABASE_ANON_KEY: 'sb_publishable_fixture',
};
const upstream = vi.fn<typeof fetch>();

async function request(host = preview, url = '/s/casa/servico/corte?origem=qr') {
  const headers = new Headers();
  let body = '';
  const res = {
    statusCode: 0, setHeader: (key: string, value: string) => headers.set(key, value),
    end: (text?: string) => { body = text || ''; },
  };
  await handler({ url, method: 'GET', headers: { host } } as IncomingMessage, res as unknown as ServerResponse);
  return { status: res.statusCode, headers, body };
}

function configure(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

describe('isolamento da entrada pública', () => {
  beforeEach(() => {
    configure(env);
    vi.stubGlobal('fetch', upstream.mockReset().mockImplementation(async () => Response.json({ slug: 'casa' })));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it.each([
    { VITE_SUPABASE_URL: undefined }, { VITE_SUPABASE_URL: live }, { SUPABASE_URL: live },
    { VITE_SUPABASE_URL: stage + ':8443' }, { VITE_SUPABASE_URL: stage + '/x' },
    { VITE_SUPABASE_URL: stage + '.invalid' }, { VITE_SUPABASE_URL: stage + '?a' },
    { VITE_SUPABASE_URL: stage.replace('https://', 'https://user@') },
    { VITE_SUPABASE_URL: 'http://localhost' }, { VITE_SUPABASE_ANON_KEY: undefined },
    { VITE_SUPABASE_ANON_KEY: 'sb_secret_fixture' }, { VITE_SUPABASE_ANON_KEY: 'malformed' },
    { VITE_SUPABASE_ANON_KEY: 'a.' + Buffer.from(JSON.stringify({ role: 'anon', ref: live.slice(8,28) })).toString('base64url') + '.b' },
    { VERCEL_ENV: undefined }, { VERCEL_TARGET_ENV: 'production' }, { VERCEL_ENV: 'production' },
  ])('falha fechada no build e no servidor %#', async change => {
    configure(change);
    const result = await request();
    expect(result.status).toBe(503);
    expect(result.headers.get('cache-control')).toBe('no-store');
    expect(result.body).not.toMatch(/supabase|fixture/i);
    expect(upstream).not.toHaveBeenCalled();
    expect(() => publicBrowserDefines({ ...env, ...change })).toThrow(/configuração/i);
  });

  it.each(['www.agendixstudio.com', 'agendixstudio.com', '', 'vizinho.vercel.app', preview + '.invalid'])('recusa host %s em Preview', async host => {
    expect((await request(host)).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each(['//www.agendixstudio.com/s/casa', 'https://www.agendixstudio.com/s/casa', '/\\other.test/s/casa'])('recusa alvo externo %s', async path => {
    expect((await request(preview, path)).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each(['preview', 'staging'])('usa só RPC e SPA relativas em %s', async target => {
    configure({ VERCEL_TARGET_ENV: target });
    const result = await request();
    expect(result.status).toBe(302);
    expect(result.headers.get('location')).toBe('/#/site/casa/servico/corte?origem=qr');
    expect(result.headers.get('x-robots-tag')).toContain('noindex');
    expect(upstream).toHaveBeenCalledWith(stage + '/rest/v1/rpc/get_public_establishment_site', expect.objectContaining({ redirect: 'error' }));
    const xml = await request(preview, '/sitemap.xml');
    expect(xml.body).not.toContain('<loc>');
    expect(xml.headers.get('cache-control')).toBe('no-store');
    expect(upstream).toHaveBeenCalledTimes(1);
    upstream.mockResolvedValueOnce(Response.json(null));
    expect((await request()).headers.get('location')).toBe('/#/book/casa?origem=qr');
    upstream.mockRejectedValueOnce(new Error('offline'));
    expect((await request()).status).toBe(503);
    upstream.mockResolvedValueOnce(new Response('', {status: 500}));
    expect((await request()).status).toBe(503);
    const browser = publicBrowserDefines({ ...env, VERCEL_TARGET_ENV: target, VITE_META_PIXEL_ID: '123' });
    expect(browser['import.meta.env.VITE_SUPABASE_URL']).toBe(JSON.stringify(stage));
    expect(browser['import.meta.env.VITE_META_PIXEL_ID']).toBeUndefined();
  });

  it.each(['www.agendixstudio.com','agendixstudio.com'])('mantém HTML e fallback local no host oficial %s', async host => {
    const prod = { ...env, VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production', VITE_SUPABASE_URL: live + '/', SUPABASE_URL: live };
    configure(prod);
    expect(publicBrowserDefines(prod)['import.meta.env.VITE_SUPABASE_URL']).toBe(JSON.stringify(live));
    expect((await request()).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
    upstream.mockResolvedValueOnce(new Response('<html>Casa</html>'));
    expect((await request(host)).body).toBe('<html>Casa</html>');
    expect(upstream).toHaveBeenCalledWith(live + '/storage/v1/object/public/published-sites/sites/casa/servico/corte.html', expect.objectContaining({redirect:'error'}));
    upstream.mockRejectedValue(new Error('offline'));
    expect((await request(host)).headers.get('location')).toBe('/#/site/casa/servico/corte?origem=qr');
  });

  it('separa imagens e exclusão de logo entre projetos', () => {
    const path = '/storage/v1/object/public/logos/casa/presenca-logo-id.webp';
    expect(safeImageUrl(live + path)).toBeUndefined();
    expect(extractSiteLogoPath(live + path, 'casa')).toBeNull();
    expect(safeImageUrl(stage + path)).toBe(stage + path);
    expect(extractSiteLogoPath(stage + path, 'casa')).toBe('casa/presenca-logo-id.webp');
  });
});

it('recusa artefato de projeto oficial sem contexto de publicação', () => {
  const browser = { VITE_SUPABASE_URL: live, VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY };
  for (const change of [{}, { VERCEL_ENV: '' }, { VERCEL_BRANCH_URL: preview }, { SUPABASE_URL: stage }]) {
    expect(() => publicBrowserDefines({ ...browser, ...change })).toThrow(/configuração/i);
  }
  expect(() => publicBrowserDefines({ ...browser, VERCEL_ENV: 'production' }, 'staging')).toThrow(/configuração/i);
  expect(publicBrowserDefines({ ...env, VITE_DEV_EMAIL: 'fixture@example.invalid' })['import.meta.env.VITE_DEV_EMAIL']).toBeUndefined();
});

it('bloqueia a entrada direta em host incompatível com o artefato', async () => {
  const { acceptsBrowserHost } = await import('../../supabase/functions/_shared/presenceOrigins');
  expect(acceptsBrowserHost(preview, live)).toBe(false);
  expect(acceptsBrowserHost('agendixstudio.com', stage)).toBe(false);
  expect(acceptsBrowserHost('www.agendixstudio.com', live)).toBe(true);
  expect(acceptsBrowserHost(preview, stage)).toBe(true);
  expect(acceptsBrowserHost(preview, undefined)).toBe(false);
  expect(acceptsBrowserHost('127.0.0.1', 'http://127.0.0.1:3109')).toBe(true);
});

it('não segue redirecionamento da RPC de homologação pelo cliente do navegador', async () => {
  configure(env);
  vi.resetModules();
  vi.doUnmock('@supabase/supabase-js');
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ config: {} }));
  vi.stubGlobal('fetch', fetcher);
  try {
    const { supabase } = await vi.importActual<typeof import('../../lib/supabase')>('../../lib/supabase');
    await supabase.rpc('get_presence_site', { p_slug: 'casa' });
    expect(fetcher).toHaveBeenCalledWith(stage + '/rest/v1/rpc/get_presence_site', expect.objectContaining({ redirect: 'error' }));
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

it('bloqueia URLs equivalentes à produção em builds locais sem contexto', async () => {
  const { acceptsBrowserHost } = await import('../../supabase/functions/_shared/presenceOrigins');
  for (const value of [live.toUpperCase(), live + '#', live + ':443/', live + '/rest', live + '.']) {
    expect(acceptsBrowserHost('localhost', value)).toBe(false);
    expect(() => publicBrowserDefines({ VITE_SUPABASE_URL: value })).toThrow(/configuração/i);
  }
});
