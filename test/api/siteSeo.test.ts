import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vercel from '../../vercel.json';
import { createVercelSiteSeoHandler, publishedStorageUrl, resolveSupabaseOrigin } from '../../api/_lib/siteSeo';

describe('Vercel SEO endpoint (/s/:slug & /sitemap.xml)', () => {
  it('routes /sitemap.xml, /s/:slug and /s/:slug/servico/:serviceId before SPA catch-all without breaking SPA exclusions', () => {
    const rewrites = (vercel as { rewrites?: Array<{ source: string; destination: string }> }).rewrites ?? [];
    expect(rewrites).toEqual([
      { source: '/sitemap.xml', destination: '/api/site-seo?kind=sitemap' },
      { source: '/s/:slug/servico/:serviceId', destination: '/api/site-seo?kind=service&slug=:slug&serviceId=:serviceId' },
      { source: '/s/:slug', destination: '/api/site-seo?kind=site&slug=:slug' },
      { source: '/((?!assets/)(?!api/).*)', destination: '/index.html' },
    ]);
  });

  it('locks Supabase storage origin to the official AgendiX project', () => {
    expect(resolveSupabaseOrigin()).toBe('https://lcqwrngscsziysyfhpfj.supabase.co');
    expect(resolveSupabaseOrigin('https://outro.supabase.co')).toBe('https://lcqwrngscsziysyfhpfj.supabase.co');
    expect(resolveSupabaseOrigin('https://lcqwrngscsziysyfhpfj.supabase.co/')).toBe('https://lcqwrngscsziysyfhpfj.supabase.co');
    expect(publishedStorageUrl('https://lcqwrngscsziysyfhpfj.supabase.co', 'sites/corte-fino.html')).toBe(
      'https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/published-sites/sites/corte-fino.html',
    );
  });

  it('serves HTML and XML with proper Content-Type and security headers while rejecting reserved slugs', async () => {
    const files = new Map<string, string>([
      ['sites/corte-fino.html', '<!DOCTYPE html><html><head><title>Corte Fino</title></head></html>'],
      ['sites/corte-fino/servico/srv-1.html', '<!DOCTYPE html><html><head><title>Corte — Corte Fino</title></head></html>'],
      ['sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>https://www.agendixstudio.com/s/corte-fino</loc></url></urlset>'],
    ]);

    const handler = createVercelSiteSeoHandler({
      readPublishedFile: async file => files.get(file) ?? null,
    });

    const siteRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=Corte-Fino'));
    expect(siteRes.status).toBe(200);
    expect(siteRes.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(siteRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(siteRes.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(siteRes.headers.get('Cache-Control')).toContain('max-age=60');
    expect(await siteRes.text()).toContain('Corte Fino');

    const serviceRes = await handler(
      new Request('https://www.agendixstudio.com/api/site-seo?kind=service&slug=corte-fino&serviceId=srv-1'),
    );
    expect(serviceRes.status).toBe(200);
    expect(serviceRes.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(await serviceRes.text()).toContain('Corte — Corte Fino');

    const xmlRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=sitemap'));
    expect(xmlRes.status).toBe(200);
    expect(xmlRes.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(await xmlRes.text()).toContain('/s/corte-fino');

    const headRes = await handler(
      new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=corte-fino', { method: 'HEAD' }),
    );
    expect(headRes.status).toBe(200);
    expect(await headRes.text()).toBe('');

    const adminRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=admin'));
    expect(adminRes.status).toBe(404);

    for (const reservedSlug of ['app', 'www', 'blog']) {
      const res = await handler(new Request(`https://www.agendixstudio.com/api/site-seo?kind=site&slug=${reservedSlug}`));
      expect(res.status).toBe(404);
    }

    const malformedRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=%ZZ'));
    expect(malformedRes.status).toBe(404);

    const traversalRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=../sitemap'));
    expect(traversalRes.status).toBe(404);

    const postRes = await handler(new Request('https://www.agendixstudio.com/api/site-seo?kind=sitemap', { method: 'POST' }));
    expect(postRes.status).toBe(405);

    const entrySource = fs.readFileSync(path.resolve(process.cwd(), 'api/site-seo.ts'), 'utf8');
    expect(entrySource).toContain('createVercelSiteSeoHandler');
  });

  it('uses .js extensions on relative ESM imports in api/site-seo.ts and api/_lib/siteSeo.ts', () => {
    for (const relFile of ['api/site-seo.ts', 'api/_lib/siteSeo.ts']) {
      const source = fs.readFileSync(path.resolve(process.cwd(), relFile), 'utf8');
      const relativeImports = Array.from(source.matchAll(/from\s+['"](\.[^'"]+)['"]/g), match => match[1]);
      expect(relativeImports.length).toBeGreaterThan(0);
      for (const specifier of relativeImports) {
        expect(specifier).toMatch(/\.js$/);
      }
    }
  });

  it('redirects valid non-reserved slugs without published HTML (302) to /#/book/<slug>', async () => {
    const handler = createVercelSiteSeoHandler({
      readPublishedFile: async () => null,
    });

    const missingHome = await handler(
      new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=salao-nao-publicado'),
    );
    expect(missingHome.status).toBe(302);
    expect(missingHome.headers.get('Location')).toBe('/#/book/salao-nao-publicado');
    expect(missingHome.headers.get('Cache-Control')).toBe('no-store');

    const withOrigem = await handler(
      new Request('https://www.agendixstudio.com/api/site-seo?kind=site&slug=salao-nao-publicado&origem=instagram'),
    );
    expect(withOrigem.status).toBe(302);
    expect(withOrigem.headers.get('Location')).toBe('/#/book/salao-nao-publicado?origem=instagram');

    const missingService = await handler(
      new Request('https://www.agendixstudio.com/api/site-seo?kind=service&slug=salao-nao-publicado&serviceId=srv-1'),
    );
    expect(missingService.status).toBe(302);
    expect(missingService.headers.get('Location')).toBe('/#/book/salao-nao-publicado');
  });
});

it('mantém o site publicado e o serviço quando o HTML ainda não sincronizou', async () => {
  const handler = createVercelSiteSeoHandler({ readPublishedFile: async () => null, isPublished: async () => true });
  const result = await handler(new Request('https://example.test/s/casa/servico/corte?origem=google'));
  expect(result.headers.get('Location')).toBe('/#/site/casa/servico/corte?origem=google');
});

it.each([
  ['?origem=google&extra=valor.invalido+1', '?origem=google'],
  ['?origem=google&origem=qr', ''],
  ['?origem=desconhecida&extra=1234', ''],
  ['?teste=1&origem=qr', '?origem=qr&teste=1'],
])('filtra parâmetros no HTML e no redirecionamento de %s', async (search, expected) => {
  const target = '/#/site/casa';
  const origin = 'https://example.test';
  const handler = createVercelSiteSeoHandler({readPublishedFile:async()=>null, isPublished:async()=>true});
  expect((await handler(new Request(origin+'/s/casa'+search))).headers.get('Location')).toBe(target+expected);
  let href = '';
  runInNewContext(fs.readFileSync('public/presenca/site-boot.js','utf8'), {
    URL, URLSearchParams, document: { currentScript: { getAttribute: () => target } },
    window: { location: { search, origin, replace: (url: string) => { href = url; } } },
  });
  expect(href).toBe(origin+target+expected);
});

it('mantém o teste na página do site mesmo quando não existe HTML nem publicação', async () => {
  const handler = createVercelSiteSeoHandler({readPublishedFile:async()=>null});
  expect((await handler(new Request('https://example.test/s/casa?teste=1'))).headers.get('Location')).toBe('/#/site/casa?teste=1');
});

it('preserva a simulação em navegadores sem URLSearchParams.size', async () => {
  class LegacyParams extends URLSearchParams {}
  Object.defineProperty(LegacyParams.prototype, 'size', { value: undefined });
  const origin = 'https://example.test';
  const target = '/#/site/casa';
  const search = '?teste=1';
  let href = '';
  runInNewContext(fs.readFileSync('public/presenca/site-boot.js','utf8'), {
    URL, URLSearchParams: LegacyParams, document: { currentScript: { getAttribute: () => target } },
    window: { location: { search, origin, replace: (url: string) => { href = url; } } },
  });
  expect(href).toBe(origin + target + search);
});
