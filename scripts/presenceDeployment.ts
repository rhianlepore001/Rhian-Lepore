import { productionOrigin, resolveSupabaseOrigin, stagingOrigin } from '../supabase/functions/_shared/presenceOrigins.js';

export function readJwtClaims(key: string) {
  const segments = key.split('.');
  if (segments.length !== 3 || !segments.every(segment => /^[\w-]+$/.test(segment))) return;
  try {
    return JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8'));
  } catch {
    return;
  }
}

export function presenceDeployment(env: NodeJS.ProcessEnv) {
  const target = env.VERCEL_TARGET_ENV ?? env.VERCEL_ENV;
  const production = env.VERCEL_ENV === 'production' && target === 'production';
  const preview = env.VERCEL_ENV === 'preview' && (target === 'preview' || target === 'staging');
  if (!production && !preview) return null;

  const origin = production ? productionOrigin : stagingOrigin;
  if (resolveSupabaseOrigin(env.VITE_SUPABASE_URL) !== origin ||
      (env.SUPABASE_URL !== undefined && resolveSupabaseOrigin(env.SUPABASE_URL) !== origin)) return null;

  const key = env.VITE_SUPABASE_ANON_KEY || '';
  if (!/^sb_publishable_[\w-]+$/.test(key)) {
    const claims = readJwtClaims(key);
    if (claims?.role !== 'anon' || claims.ref !== new URL(origin).hostname.split('.')[0]) return null;
  }
  return { origin, key, preview };
}
