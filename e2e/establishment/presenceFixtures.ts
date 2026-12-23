import type { Page, Route } from '@playwright/test';

export const owner = 'b0000000-0000-4000-8000-000000000001';
export const serviceId = 'b0000000-0000-4000-8000-000000000020';
export const teamId = 'b0000000-0000-4000-8000-000000000030';
export const profile = { id: owner, business_slug: 'mock-house', business_name: 'Casa Mock (fictícia)', user_type: 'barber', region: 'BR', address_street: 'Rua Teste, 20 — Pinheiros, São Paulo', phone: null, logo_url: '/presenca/demo-logo-barber.svg', cover_photo_url: '/demo/barbearia/capa.webp', role: 'owner', company_id: owner, full_name: 'Dono Fictício', tutorial_completed: true, subscription_status: 'active', trial_ends_at: null };
export const beautyProfile = { ...profile, user_type: 'beauty', business_name: 'Studio Mock (fictício)', logo_url: '/presenca/demo-logo-salon.svg', cover_photo_url: '/presenca/rhian/salon-hero.webp' };
export const config = { style: 'dark', preset: 'urban', headline: 'Barbearia em Pinheiros', about: 'Corte com hora marcada.', accent: '#C89B79', offer: { enabled: false, title: '', condition: '' }, contact: { addressNote: 'Ao lado do metrô Fradique Coutinho' }, differences: ['Atendimento reservado.'], faq: [], sections: [{ id: 'services', enabled: true }, { id: 'gallery', enabled: true }, { id: 'team', enabled: true }, { id: 'reviews', enabled: true }, { id: 'club', enabled: true }, { id: 'faq', enabled: true }, { id: 'location', enabled: true }], seoTitle: 'Casa Mock — barbearia em Pinheiros', seoDescription: 'Cortes com hora marcada em Pinheiros.' };
const catalog = {
  get_public_establishment_site: { config },
  get_public_profile_by_slug: profile,
  get_public_business_settings_json: { business_hours: { mon: { isOpen: true, blocks: [{ start: '09:00', end: '20:00' }] }, sun: { isOpen: false, blocks: [] } } },
  get_public_categories_catalog: [{ id: 'cat-1', name: 'Cabelo' }],
  get_public_services_catalog: [{ id: serviceId, name: 'Corte com tesoura', category_id: 'cat-1', description: 'Corte personalizado.', price: 50, duration_minutes: 30, active: true, image_url: '/demo/barbearia/servico-corte-masculino.webp' }],
  get_public_team_catalog: [{ id: teamId, name: 'Profissional Ativo', active: true, deleted_at: null, photo_url: '/demo/barbearia/perfil.webp' }, { id: 'old-team', name: 'Ex Profissional', active: false, photo_url: '/demo/barbearia/perfil.webp' }, { id: 'deleted-team', name: 'Removido', active: true, deleted_at: '2026-01-01' }],
  get_public_gallery_catalog: [],
  get_public_customer_reviews: { average: 4.8, total: 1, reviews: [{ id: 'review1', rating: 5, comment: 'Ótimo corte. Meu contato é cliente@example.test ou 11999998888.', customer_name: 'Nome Completo Privado', customer_phone: '11999998888' }] },
  get_public_membership_plans: [],
};

export async function json(route: Route, body: unknown, status = 200) {
  const single = route.request().headers().accept?.includes('vnd.pgrst.object+json');
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(single && Array.isArray(body) ? body[0] ?? null : body) });
}

export async function mockPublic(page: Page, published = true, authenticated = false, themeProfile = profile) {
  const calls: string[] = [];
  const user = { id: owner, email: 'owner@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: { full_name: 'Dono Fictício' }, created_at: '2026-01-01T00:00:00Z' };
  const jwtPart = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const session = { access_token: `${jwtPart({ alg: 'HS256', typ: 'JWT' })}.${jwtPart({ sub: owner, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400 })}.fake-signature`, refresh_token: 'test-refresh', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, token_type: 'bearer', user };
  if (authenticated) await page.addInitScript(({ session }) => localStorage.setItem('sb-presence-e2e-auth-token', JSON.stringify(session)), { session });
  await page.route('**/*.supabase.co/**', async route => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.split('/').pop() || '';
    calls.push(endpoint);
    if (url.pathname.includes('/auth/')) return json(route, endpoint === 'user' ? user : session);
    if (endpoint === 'get_public_profile_by_slug') return json(route, themeProfile);
    if (endpoint in catalog) return json(route, endpoint === 'get_public_establishment_site' && !published ? null : catalog[endpoint as keyof typeof catalog]);
    if (endpoint === 'profiles') return json(route, [themeProfile]);
    if (endpoint === 'establishment_sites') return json(route, { code: 'PGRST205', message: 'Table not found' }, 404);
    if (endpoint === 'get_auth_company_id') return json(route, owner);
    if (endpoint === 'get_auth_role') return json(route, 'owner');
    return json(route, []);
  });
  return calls;
}
