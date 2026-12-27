import type { IncomingMessage, ServerResponse } from 'node:http';
import { createVercelSiteSeoHandler, publishedStorageUrl } from './_lib/siteSeo.js';
import { presenceDeployment } from '../scripts/presenceDeployment.js';
import { officialHosts } from '../supabase/functions/_shared/presenceOrigins.js';

function reject(res: ServerResponse, status = 503) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.end();
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const deployment = presenceDeployment(process.env);
  const host = req.headers.host?.toLowerCase();
  if (!deployment || !host) return reject(res);
  const { origin, preview, key } = deployment;
  const previewHost = /^[a-z0-9-]+\.vercel\.app$/.test(host) &&
    [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].includes(host);
  if (preview ? !previewHost : !officialHosts.includes(host)) return reject(res);

  if (!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) return reject(res, 400);
  let targetUrl: URL;
  try {
    targetUrl = new URL(req.url, 'https://' + host);
    if (targetUrl.host !== host) return reject(res, 400);
  } catch {
    return reject(res, 400);
  }

  const seoHandler = createVercelSiteSeoHandler({
    async isPublished(slug) {
      try {
        const result = await fetch(origin + '/rest/v1/rpc/get_public_establishment_site', {
          method: 'POST',
          headers: { apikey: key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_slug: slug }),
          signal: AbortSignal.timeout(2500),
          cache: 'no-store',
          redirect: 'error',
        });
        if (!result.ok) throw new Error('site_read_failed');
        const site = await result.json();
        if (site === null) return false;
        if (typeof site !== 'object' || Array.isArray(site)) throw new Error('site_read_failed');
        return true;
      } catch (error) {
        if (preview) throw error;
        return true;
      }
    },
    async readPublishedFile(path) {
      if (preview) return null;
      try {
        const response = await fetch(publishedStorageUrl(origin, path), {
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(2500),
        });
        return response.ok ? await response.text() : null;
      } catch {
        return null;
      }
    },
  });

  try {
    const response = await seoHandler(new Request(targetUrl, { method: req.method || 'GET' }));
    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    if (preview) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
    }
    res.end(req.method === 'HEAD' || response.body === null ? undefined : await response.text());
  } catch {
    reject(res);
  }
}
