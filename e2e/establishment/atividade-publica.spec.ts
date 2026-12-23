import { expect, test, type Page } from '@playwright/test';
import { beautyProfile, config, json, mockPublic, profile } from './presenceFixtures';

const booking = 'iframe[title="Agendamento do estabelecimento"]';
const statistics = '.es-measure';
const directory = 'artifacts/visual-critique/presenca/atividade-publica';

async function photo(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${directory}/${page.viewportSize()!.width}-${name}.png`, animations: 'disabled' });
}

async function open(page: Page, {
  theme = profile, style = 'dark', primaryAction = 'booking', query = '?origem=google',
  headline = theme.business_name, retry = false, authenticated = false,
} = {}) {
  const events: { p_view: string; p_kind: string; p_source: string; p_slug: string }[] = [];
  const maps: string[] = [];
  const outgoing: string[] = [];
  await page.context().route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://localhost:3015') return route.continue();
    if (url.hostname === 'www.google.com' && url.searchParams.get('output') === 'embed') {
      maps.push(route.request().headers().referer ?? '');
      return route.fulfill({ contentType: 'text/html', body: '<p>Mapa fictício</p>' });
    }
    if (url.hostname === 'wa.me' || url.hostname === 'www.google.com') {
      outgoing.push(url.hostname);
      return route.fulfill({ contentType: 'text/html', body: 'Saída simulada' });
    }
    return route.abort();
  });
  await page.context().routeWebSocket(/^(?!ws:\/\/localhost:3015)/, socket => socket.close());
  await mockPublic(page, true, authenticated, theme);
  await page.route('**/get_public_establishment_site*', route => json(route, {
    config: {
      ...config, style, headline, primaryAction, preset: theme === beautyProfile ? 'salon' : 'urban',
      background: style === 'dark' ? '#09090B' : '#FBF7F0',
      about: 'Dados fictícios.', contact: { ...config.contact, phone: '11900000000' },
    },
  }));
  await page.route('**/record_presence_event*', async route => {
    const headers = await route.request().allHeaders();
    expect(headers.referer).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
    expect(headers.authorization).toBeUndefined();
    events.push(route.request().postDataJSON());
    return json(route, true, retry && events.length === 1 ? 503 : 200);
  });
  await page.goto('/#/site/mock-house' + query);
  await expect(page.locator('.establishment').first()).toHaveAttribute('data-style', style);
  await expect(page.locator('.es-hero.es-has-cover img')).toBeVisible();
  await page.locator('.es-hero img').evaluate(node => (node as HTMLImageElement).decode());
  return { events, maps, outgoing };
}

for (const theme of [profile, beautyProfile]) {
  for (const style of ['light', 'dark']) {
    const variant = theme.user_type + '-' + style;
    test('vitrine ' + variant, async ({ page }) => {
      const { events } = await open(page, { theme, style });
      await photo(page, variant + '-inicio');
      if (page.viewportSize()!.width < 768) {
        const choiceBottom = await page.locator(statistics).evaluate(el => el.getBoundingClientRect().bottom);
        const stickyTop = await page.locator('.es-sticky').evaluate(el => el.getBoundingClientRect().top);
        expect(choiceBottom).toBeLessThanOrEqual(stickyTop);
      }
      await page.locator(statistics).evaluate(el => el.scrollIntoView({ block: 'center' }));
      await photo(page, variant + '-escolha');
      expect(events).toHaveLength(0);
      await expect(page.locator('.es-hero')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

test('título longo com capa mantém a escolha e ações dentro da seção', async ({ page }) => {
  await open(page, { headline: 'Casa fictícia em Pinheiros — cuidado especial para cabelos cacheados, tratamento, corte e finalização em ambiente reservado para você e sua família' });
  await expect(page.locator(statistics)).toBeVisible();
  await page.locator('.es-hero-copy').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await photo(page, 'titulo-longo');
  expect(await page.locator('.es-hero').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Recusar' }).click({ timeout: 4000 });
});

test('Google, aviso, recusa e nova escolha com repetição de envio e agenda real', async ({ page }) => {
  const { events } = await open(page, { retry: true });
  const hero = page.locator('.es-hero-actions .es-button');
  const frame = page.locator(booking);
  const coverHeight = () => page.locator('.es-hero-media').evaluate(el => el.clientHeight);
  await expect(page.locator(statistics)).toBeVisible();
  const initialHeight = await coverHeight();
  await page.getByRole('button', { name: 'Saiba mais' }).click();
  await expect(page.getByRole('dialog')).toContainText('Revogar');
  await photo(page, 'privacidade');
  await page.getByRole('button', { name: 'Entendi' }).click();
  await page.getByRole('button', { name: 'Recusar' }).click();
  await expect(page.locator(statistics)).toContainText('desativadas');
  if (page.viewportSize()!.width < 768) expect(await coverHeight()).toBe(initialHeight);
  await photo(page, 'recusa');
  await hero.click();
  await expect(frame).toHaveAttribute('src', /origem=google/);
  await expect(frame.contentFrame().locator('#booking-root')).toBeVisible();
  expect(events).toHaveLength(0);
  await page.locator('.es-booking-dialog .es-dialog-close').click();
  await page.getByRole('button', { name: 'Alterar escolha' }).click();
  await page.getByRole('button', { name: 'Permitir' }).click();
  await expect.poll(() => events.length).toBe(2);
  expect(events[0]).toEqual({ p_slug: 'mock-house', p_kind: 'view', p_view: expect.stringMatching(/^[a-f0-9-]{36}$/), p_source: 'google' });
  expect(events[1]).toEqual(events[0]);
  if (page.viewportSize()!.width < 768) expect(await coverHeight()).toBe(initialHeight);
  await photo(page, 'permissao');
  await hero.click();
  await expect.poll(() => events[2]).toEqual({ ...events[0], p_kind: 'booking' });
  await expect(frame.contentFrame().locator('#booking-root')).toBeVisible();
  await photo(page, 'agendamento');
  await page.locator('.es-booking-dialog .es-dialog-close').click();
  await hero.click();
  await expect(frame).toHaveAttribute('src', /origem=google/);
  await page.locator('.es-booking-dialog .es-dialog-close').click();
  await page.getByRole('button', { name: 'Revogar' }).click();
  await page.locator('.es-hero-actions a.es-ghost').click();
  await expect(page.locator(statistics)).toContainText('desativadas');
  if (page.viewportSize()!.width < 768) expect(await coverHeight()).toBe(initialHeight);
  expect(events).toHaveLength(3);
});

test('visita presencial e saídas distintas para mapa e WhatsApp', async ({ page }) => {
  const { events, maps, outgoing } = await open(page, { primaryAction: 'visit', query: '?origem=qr', theme: beautyProfile, style: 'light' });
  await page.getByRole('button', { name: 'Permitir' }).click();
  await expect.poll(() => events[0]?.p_source).toBe('qr');
  await page.locator('.es-hero-actions .es-button').click();
  await expect(page.locator('.es-map')).toBeInViewport();
  await expect(page.locator('.es-map iframe')).toHaveCount(0);
  expect(maps).toEqual([]);
  await photo(page, 'visita');
  await page.getByRole('button', { name: 'Explorar mapa' }).click();
  await expect.poll(() => maps).toEqual(['']);
  await page.getByRole('button', { name: 'Bloquear mapa' }).click();
  await expect(page.locator('.es-map iframe')).toHaveCount(0);
  expect(events.map(event => event.p_kind)).toEqual(['view']);
  await page.locator('.es-location-actions a.es-button').click();
  await expect.poll(() => events[1]?.p_kind).toBe('directions');
  await page.locator('.es-location-actions a.es-ghost').click();
  await expect.poll(() => events[2]?.p_kind).toBe('whatsapp');
  await expect.poll(() => outgoing).toEqual(['www.google.com', 'wa.me']);
  expect(events.every(event => event.p_view === events[0].p_view)).toBe(true);
  await expect(page.locator(booking)).toHaveCount(0);
});

test('teste do dono sem medição, saída ou reserva', async ({ page }) => {
  const { events, maps, outgoing } = await open(page, { query: '?teste=1', theme: beautyProfile });
  await expect(page.locator('.es-test-banner')).toBeVisible();
  await expect(page.locator(statistics)).toHaveCount(0);
  await page.locator('.es-hero-actions .es-button').click();
  await expect(page.getByText(/Teste sem reserva/)).toBeVisible();
  await photo(page, 'teste');
  await page.locator('.es-hero-actions .es-ghost').click();
  await expect(page.getByText(/Teste sem abrir o WhatsApp/)).toBeVisible();
  await page.locator('.es-location-actions .es-button').click();
  await expect(page.getByText(/Teste sem abrir a rota/)).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect({ maps, outgoing, events }).toEqual({ maps: [], outgoing: [], events: [] });
});

test('sessão do estabelecimento não mede e mantém o contato funcional', async ({ page }) => {
  const { events, outgoing } = await open(page, { authenticated: true, primaryAction: 'whatsapp' });
  const contact = page.locator('.es-hero-actions .es-button');
  await expect(contact).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  await contact.click();
  await expect.poll(() => outgoing).toEqual(['wa.me']);
  await expect(page.locator(statistics)).toHaveCount(0);
  expect(events).toHaveLength(0);
});
