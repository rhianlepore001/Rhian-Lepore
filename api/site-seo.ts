import type { IncomingMessage, ServerResponse } from 'node:http';
import { createVercelSiteSeoHandler, publishedStorageUrl, resolveSupabaseOrigin } from './_lib/siteSeo.js';

const supabaseOrigin = resolveSupabaseOrigin(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL);

const seoHandler = createVercelSiteSeoHandler({
  async isPublished(slug) {
    const key = process.env.VITE_SUPABASE_ANON_KEY;
    if (!key) return true;
    try {
      const result = await fetch(`${supabaseOrigin}/rest/v1/rpc/get_public_establishment_site`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_slug: slug }),
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      });
      return !result.ok || (await result.json()) !== null;
    } catch {
      return true;
    }
  },
  async readPublishedFile(path) {
    try {
      const response = await fetch(publishedStorageUrl(supabaseOrigin, path), {
        cache: 'no-store',
      });
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    }
  },
});

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host || 'www.agendixstudio.com';
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' && protoHeader.split(',')[0].trim() === 'http' ? 'http' : 'https';
  let targetUrl: URL;
  try {
    targetUrl = new URL(req.url || '/', `${proto}://${host}`);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Bad Request');
    return;
  }

  const response = await seoHandler(new Request(targetUrl.href, { method: req.method || 'GET' }));
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  if (req.method === 'HEAD' || response.body === null) {
    res.end();
    return;
  }

  const text = await response.text();
  res.end(text);
}
