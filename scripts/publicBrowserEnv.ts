import { isManagedProject } from '../supabase/functions/_shared/presenceOrigins';
import { presenceDeployment, readJwtClaims } from './presenceDeployment';

const PUBLIC_BROWSER_VARIABLES = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_META_PIXEL_ID',
  'VITE_DEV_EMAIL',
  'VITE_STRIPE_PRICE_SOLO_BRL',
  'VITE_STRIPE_PRICE_TEAM_BRL',
  'VITE_STRIPE_PRICE_SOLO_EUR',
  'VITE_STRIPE_PRICE_TEAM_EUR',
];

export function publicBrowserDefines(environment: Record<string, string>, mode?: string) {
  const preview = mode === 'staging' || mode === 'preview';
  if (preview || Object.keys(environment).some(name => /^VERCEL(_|$)/.test(name)) ||
      isManagedProject(environment.VITE_SUPABASE_URL) || isManagedProject(environment.SUPABASE_URL)) {
    const deployment = presenceDeployment(environment);
    if (!deployment || (preview && !deployment.preview)) throw new Error('Configuração do Supabase incompatível com o ambiente da Vercel.');
    environment = { ...environment, VITE_SUPABASE_URL: deployment.origin };
    if (deployment.preview) {
      delete environment.VITE_META_PIXEL_ID;
      delete environment.VITE_DEV_EMAIL;
    }
  }
  const supabaseKey = environment.VITE_SUPABASE_ANON_KEY?.trim();
  const role = supabaseKey ? readJwtClaims(supabaseKey)?.role : undefined;
  if (supabaseKey?.startsWith('sb_secret_') || (role !== undefined && role !== 'anon')) {
    throw new Error('VITE_SUPABASE_ANON_KEY requer a chave publicável ou a chave anon do Supabase.');
  }

  return Object.fromEntries(PUBLIC_BROWSER_VARIABLES
    .filter((name) => environment[name] !== undefined)
    .map((name) => [`import.meta.env.${name}`, JSON.stringify(environment[name])]));
}
