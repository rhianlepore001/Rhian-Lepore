import { expect, test, type Page } from '@playwright/test';

const shots = process.env.DASHBOARD_SCREENSHOTS || 'artifacts/visual-critique/dashboard-presenca';
const ownerA = 'b0000000-0000-4000-8000-000000000001';
const other = 'b0000000-0000-4000-8000-000000000002';
const empty = { views: 0, booking: 0, whatsapp: 0, directions: 0, linked: 0, limited: false };
const full = { ...empty, views: 27, linked: 4, whatsapp: 8, booking: 3, directions: 2 };
type Summary = typeof empty | null | 'error';

async function dashboard(page: Page, theme: string, mode: string, role = 'owner', owner = ownerA) {
  const id = role === 'staff' ? other : owner;
  const profile = {
    id, role, company_id: owner, user_type: theme, region: 'BR', business_slug: 'casa-ficticia',
    full_name: 'Alex Fictício', business_name: theme === 'beauty' ? 'Salão Fictício' : 'Barbearia Fictícia',
    tutorial_completed: true, subscription_status: 'active', public_booking_enabled: true,
  };
  const user = { id, email: 'alex@example.test', role: 'authenticated', aud: 'authenticated', app_metadata: {}, user_metadata: {} };
  const jwtPart = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Date.parse('2026-10-15T13:00:00Z') / 1000 + 86400;
  const session = {
    access_token: `${jwtPart({ alg: 'HS256', typ: 'JWT' })}.${jwtPart({ sub: id, role: 'authenticated', aud: 'authenticated', exp })}.fixture`,
    expires_at: exp, expires_in: 86400, token_type: 'bearer', refresh_token: 'mock-refresh', user,
  };
  await page.addInitScript(({ session, mode }) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
    localStorage.setItem('agendix_color_mode', mode);
  }, { session, mode });
  await page.clock.setFixedTime(new Date('2026-10-15T13:00:00Z'));
  const mock = { value: full as Summary, calls: 0, ready: Promise.resolve(), errors: [] as string[] };
  page.on('pageerror', error => mock.errors.push(error.message));
  await page.routeWebSocket('**/*', () => {});
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:3013') return route.abort();
    if (!url.pathname.startsWith('/__dashboard_mock/')) return route.continue();
    const endpoint = url.pathname.split('/').pop();
    const json = (body: unknown, status = 200) => {
      const single = route.request().headers().accept?.includes('vnd.pgrst.object+json');
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(single && Array.isArray(body) ? body[0] ?? null : body) });
    };
    if (endpoint === 'presence_summary') {
      mock.calls++;
      await mock.ready;
      if (mock.value === 'error') return json({ message: 'Falha simulada' }, 500);
      return json(mock.value);
    }
    if (endpoint === 'presence_traffic') return json({
      ...full, as_of: '2026-10-15T13:00:00Z', since: '2026-09-15T13:00:00Z',
      sources: { google: 20, instagram: 3, qr: 2, other: 1, unknown: 1 },
    });
    if (endpoint === 'presence_results') return json({
      action: 'booking', total: 7, linked: 4, bookings: 5, completed: 4, links: { google: 4 },
      first: 0, returning: 0, conflicts: 0, paid: 0, revenue: null, declared: {}, review_configured: false,
    });
    if (endpoint === 'profiles') return json([profile]);
    if (endpoint === 'get_public_profile_by_slug') return json(profile);
    if (endpoint === 'team_members') return json([{ id: other, name: 'Equipe Fictícia', active: true }]);
    if (endpoint === 'get_dashboard_stats') return json({});
    if (endpoint === 'get_auth_company_id') return json(owner);
    if (endpoint === 'get_auth_role') return json(role);
    if (endpoint === 'establishment_sites') return json([{ company_id: owner, published: true, published_config: {}, draft_config: {}, presence_enabled: true }]);
    if (endpoint === 'appointments' && url.searchParams.get('select') === '*,clients(name)' && url.searchParams.has('origin')) {
      return json([{ id: '1', appointment_time: '2026-10-15T13:30:00Z', service: 'Corte', status: 'Confirmed', clients: { name: 'Cliente Fictício' }, price: 50 }]);
    }
    if (url.pathname.includes('/auth/')) return json(endpoint === 'user' ? user : session);
    return json([]);
  });
  return mock;
}

const preview = (page: Page) => page.getByRole('region', { name: /Presença/i });
const agenda = (page: Page) => page.getByRole('button', { name: 'Abrir na Agenda' });
const shot = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${shots}/${page.viewportSize()!.width}-${name}.png`, animations: 'disabled' });
};

for (const theme of ['barber', 'beauty']) {
  for (const mode of ['light', 'dark']) {
    test(`${theme} ${mode} • somente após confirmação, teclado, preferência e detalhes`, async ({ page }) => {
      const mock = await dashboard(page, theme, mode);
      let release!: () => void;
      mock.ready = new Promise(resolve => { release = resolve; });
      await page.goto('/#/');
      await expect(agenda(page)).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
      const card = preview(page);
      await expect(card).toHaveCount(0);
      const prefix = `${theme}-${mode}`;
      await shot(page, `${prefix}-inicio`);
      release();
      await expect(card).toBeVisible();
      expect(mock.calls).toBe(1);
      await expect(card).toContainText('27');
      await expect(card).toContainText('30 dias');
      await expect(card).toContainText('4');
      const toggle = card.getByRole('button', { name: /Presença/i });
      const details = card.getByRole('link', { name: /detalhes/i });
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      for (const control of [toggle, details]) {
        const box = await control.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      await expect(agenda(page)).toBeInViewport({ ratio: 1 });
      expect((await card.boundingBox())!.height).toBeLessThanOrEqual(120);
      expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await shot(page, `${prefix}-expandido`);
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await expect(card.getByText('27', { exact: true })).toBeHidden();
      await expect(details).toBeVisible();
      await shot(page, `${prefix}-recolhido`);
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await details.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#\/configuracoes\/meu-site\?aba=presenca$/);
      await expect(page.getByRole('tab', { name: /Divulgar/ })).toHaveAttribute('aria-selected', 'true', { timeout: 15_000 });
      await expect(page.getByText('Atividade do site', { exact: true })).toBeInViewport({ ratio: 1 });
      await shot(page, prefix+'-detalhes');
      expect(mock.errors).toEqual([]);
    });
  }
}

for (const [theme, mode] of [['barber', 'light'], ['barber', 'dark'], ['beauty', 'light'], ['beauty', 'dark']]) {
  test(`${theme} ${mode} • erro, sem publicação ou sem sinais preservam a posição da agenda`, async ({ page }) => {
    const mock = await dashboard(page, theme, mode);
    const states: [string, Summary][] = [
      ['sem-publicacao', null], ['zero', empty], ['erro', 'error'],
      ['parcial', { ...empty, whatsapp: 2, views: 5, limited: true }],
    ];
    let top: number | undefined;
    for (const [label, state] of states) {
      mock.value = state;
      const response = page.waitForResponse(res => res.url().endsWith('/rpc/presence_summary'));
      if (top === undefined) await page.goto('/#/');
      else await page.reload();
      await response;
      await expect(agenda(page)).toBeVisible({ timeout: 15_000 });
      const card = preview(page);
      if (label === 'parcial') {
        await expect(card).toContainText(/dados parciais/i);
        await expect(card).toContainText(/2 cliques.*WhatsApp/i);
        await expect(card).not.toContainText(/atendimento|venda|reserva|visitante/i);
        await expect(agenda(page)).toBeInViewport({ ratio: 1 });
      } else {
        await expect(card).toHaveCount(0);
        const currentTop = (await agenda(page).boundingBox())!.y;
        top ??= currentTop;
        expect(currentTop).toBe(top);
      }
      await shot(page, `${theme}-${mode}-${label}`);
    }
    expect(mock.calls).toBe(states.length);
    expect(mock.errors).toEqual([]);
  });
}

test('profissional da equipe não consulta o resumo e mantém a agenda', async ({ page }) => {
  const mock = await dashboard(page, 'beauty', 'light', 'staff');
  await page.goto('/#/');
  await expect(agenda(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Comissões', { exact: true }).first()).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
  await shot(page, 'beauty-light-equipe');
  expect(mock.calls).toBe(0);
  expect(mock.errors).toEqual([]);
});

test('detalhes mostram o mesmo período e voltar não revela a resposta antiga em caso de erro', async ({ page }) => {
  const mock = await dashboard(page, 'barber', 'dark');
  await page.goto('/#/');
  await preview(page).getByRole('link', { name: /detalhes/i }).click();
  const activity = page.getByRole('region', { name: 'Atividade do site' });
  await expect(activity.getByRole('heading', { name: '27 aberturas' })).toBeVisible({ timeout: 15_000 });
  await expect(activity.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'barber-dark-detalhes');
  mock.value = 'error';
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('section[aria-label="Presença"]')) document.body.dataset.flashed = 'true';
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  const response = page.waitForResponse(res => res.url().endsWith('/rpc/presence_summary'));
  await page.goBack();
  expect((await response).status()).toBe(500);
  await expect(agenda(page)).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
  expect(await page.locator('body').getAttribute('data-flashed')).toBeNull();
  expect(mock.errors).toEqual([]);
});

test('duas contas no mesmo navegador mantêm seus próprios dados e preferência', async ({ page, context }) => {
  await dashboard(page, 'barber', 'dark');
  await page.goto('/#/');
  const toggle = preview(page).getByRole('button');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.close();

  const second = await context.newPage();
  const mock = await dashboard(second, 'beauty', 'light', 'owner', other);
  mock.value = { ...empty, views: 901 };
  await second.goto('/#/');
  const nextCard = preview(second);
  await expect(nextCard).toContainText('901', { timeout: 15_000 });
  await expect(nextCard).not.toContainText('27');
  await expect(nextCard.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  await shot(second, 'beauty-light-outra-empresa');
  await second.close();
});
